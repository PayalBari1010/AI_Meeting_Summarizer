from flask import Flask, request, jsonify, send_file
from flask_cors import CORS
import os
import tempfile
import whisper
from transformers import pipeline
from deep_translator import GoogleTranslator
from reportlab.lib.pagesizes import A4
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, PageBreak
from reportlab.lib.styles import getSampleStyleSheet
# MoviePy is optional; quiet static checkers if missing
try:
    from moviepy.editor import VideoFileClip  # pyright: ignore[reportMissingImports]
    HAS_MOVIEPY = True
except Exception:
    HAS_MOVIEPY = False
import subprocess
import datetime
import torch
import sqlite3
from typing import Optional

try:
    # Optional: Google Drive upload via service account
    from pydrive2.auth import GoogleAuth  # pyright: ignore[reportMissingImports]
    from pydrive2.drive import GoogleDrive  # pyright: ignore[reportMissingImports]
    HAS_PYDRIVE2 = True
except Exception:
    HAS_PYDRIVE2 = False

# ======================= #
# 1️⃣ INITIAL SETUP
# ======================= #
app = Flask(__name__)
CORS(app)
UPLOAD_FOLDER = "uploads"
SUMMARY_FOLDER = "summaries"
os.makedirs(UPLOAD_FOLDER, exist_ok=True)
os.makedirs(SUMMARY_FOLDER, exist_ok=True)
DB_PATH = os.path.join(os.path.dirname(__file__), "summaries.db")

device = "cuda" if torch.cuda.is_available() else "cpu"
print("✅ Device:", device)

# ======================= #
# 2️⃣ LOAD LOCAL MODELS
# ======================= #
print("⏳ Loading models...")
asr_model = whisper.load_model("tiny")
summarizer = pipeline("summarization", model="facebook/bart-large-cnn")
print("✅ Models loaded successfully!")

# ======================= #
# 3️⃣ HELPERS
# ======================= #
def init_db():
    conn = sqlite3.connect(DB_PATH)
    try:
        cur = conn.cursor()
        cur.execute(
            """
            CREATE TABLE IF NOT EXISTS summaries (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                title TEXT,
                created_at TEXT NOT NULL,
                transcription TEXT NOT NULL,
                key_points TEXT NOT NULL,
                key_decisions TEXT NOT NULL,
                task_assignments TEXT NOT NULL,
                pdf_filename TEXT NOT NULL
            )
            """
        )
        conn.commit()
    finally:
        conn.close()

init_db()
def extract_audio(video_path):
    """Extract or compress audio from a video for Whisper."""
    if HAS_MOVIEPY and video_path.lower().endswith((".mp4", ".mkv", ".mov", ".avi")):
        try:
            clip = VideoFileClip(video_path)
            compressed_path = tempfile.mktemp(suffix=".mp4")
            clip.write_videofile(compressed_path, bitrate="800k", audio_codec="aac", verbose=False, logger=None)
            video_path = compressed_path
        except Exception:
            # If moviepy fails, fall back to direct ffmpeg extraction
            pass

    audio_path = tempfile.mktemp(suffix=".mp3")
    cmd = ["ffmpeg", "-i", video_path, "-vn", "-acodec", "libmp3lame", "-ar", "44100", "-ac", "2", audio_path]
    subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    return audio_path


def chunk_text(text, max_tokens=700):
    words = text.split()
    return [" ".join(words[i:i + max_tokens]) for i in range(0, len(words), max_tokens)]


def structured_summary(text):
    key_points = summarizer(text, max_length=120, min_length=40, do_sample=False)[0]['summary_text']
    key_decisions = summarizer("Decisions made: " + text, max_length=80, min_length=20, do_sample=False)[0]['summary_text']
    task_assignments = summarizer("Tasks assigned: " + text, max_length=80, min_length=20, do_sample=False)[0]['summary_text']

    return {
        "Key Points": key_points,
        "Key Decisions": key_decisions,
        "Task Assignments": task_assignments
    }


def create_pdf(transcription, summary_dict):
    pdf_path = tempfile.mktemp(suffix=".pdf")
    doc = SimpleDocTemplate(pdf_path, pagesize=A4)
    styles = getSampleStyleSheet()
    story = []

    # Page 1: Transcription
    story.append(Paragraph("Meeting Transcription", styles['Title']))
    story.append(Spacer(1, 12))
    for line in transcription.split("\n"):
        story.append(Paragraph(line, styles['Normal']))
    story.append(PageBreak())

    # Page 2: Structured Summary
    story.append(Paragraph("Meeting Summary", styles['Title']))
    story.append(Spacer(1, 12))
    for section, content in summary_dict.items():
        story.append(Paragraph(f"<b>{section}</b>", styles['Heading2']))
        story.append(Paragraph(content, styles['Normal']))
        story.append(Spacer(1, 12))

    doc.build(story)
    return pdf_path

# ======================= #
# 4️⃣ MAIN SUMMARIZER FUNCTION
# ======================= #
def summarize_meeting(file_path, target_lang="en"):
    # Step 1: Extract audio if video
    ext = os.path.splitext(file_path)[1].lower()
    if ext in [".mp4", ".mkv", ".mov", ".avi"]:
        file_path = extract_audio(file_path)

    # Step 2: Transcription
    print("🔍 Transcribing speech...")
    result = asr_model.transcribe(file_path, verbose=False)

    # Simulate speakers (alternate)
    transcription_lines = []
    speaker_id = 1
    for seg in result["segments"]:
        text = seg["text"].strip()
        transcription_lines.append(f"Speaker {speaker_id}: {text}")
        speaker_id = 2 if speaker_id == 1 else 1

    transcription_text = "\n".join(transcription_lines)

    # Step 3: Summarization
    print("✂️ Summarizing transcript...")
    chunks = chunk_text(transcription_text)
    summaries = []
    for chunk in chunks:
        summary = summarizer(chunk, max_length=100, min_length=25, do_sample=False)[0]['summary_text']
        summaries.append(summary)
    final_summary = " ".join(summaries)
    summary_dict = structured_summary(final_summary)

    # Step 4: Optional Translation
    if target_lang != "en":
        print(f"🌍 Translating summary to {target_lang}...")
        try:
            for key in summary_dict:
                summary_dict[key] = GoogleTranslator(source='auto', target=target_lang).translate(summary_dict[key])
            transcription_text = GoogleTranslator(source='auto', target=target_lang).translate(transcription_text)
        except Exception as e:
            transcription_text += f"\n⚠️ Translation failed: {e}"

    # Step 5: PDF generation
    pdf_filename = f"meeting_summary_{datetime.datetime.now().strftime('%Y%m%d_%H%M%S')}.pdf"
    pdf_path = os.path.join(SUMMARY_FOLDER, pdf_filename)
    temp_pdf = create_pdf(transcription_text, summary_dict)
    os.replace(temp_pdf, pdf_path)

    return transcription_text, summary_dict, pdf_filename

# ======================= #
# 5️⃣ FLASK ROUTES
# ======================= #
@app.route('/upload', methods=['POST'])
def upload_recording():
    """Handles meeting recording upload and returns summary & PDF."""
    if 'file' not in request.files:
        return jsonify({"error": "No file provided"}), 400

    file = request.files['file']
    target_lang = request.form.get("lang", "en")
    save_path = os.path.join(UPLOAD_FOLDER, file.filename)
    file.save(save_path)

    try:
        transcription, summary_dict, pdf_filename = summarize_meeting(save_path, target_lang)
        return jsonify({
            "status": "success",
            "transcription": transcription,
            "summary": summary_dict,
            "pdf_url": f"/download/{pdf_filename}"
        })
    except Exception as e:
        return jsonify({"error": str(e)}), 500


@app.route('/download/<filename>', methods=['GET'])
def download_summary(filename):
    """Allows summary PDF download."""
    file_path = os.path.join(SUMMARY_FOLDER, filename)
    if not os.path.exists(file_path):
        return jsonify({"error": "File not found"}), 404
    return send_file(file_path, as_attachment=True)


@app.route('/save-summary', methods=['POST'])
def save_summary():
    """Persist a summary/transcript and return the saved record id."""
    data = request.get_json(silent=True) or {}
    title = data.get("title") or f"Meeting {datetime.datetime.now().strftime('%Y-%m-%d %H:%M')}"
    transcription = data.get("transcription")
    summary = data.get("summary") or {}
    pdf_url = data.get("pdf_url")

    if not transcription or not summary or not isinstance(summary, dict) or not pdf_url:
        return jsonify({"error": "Missing transcription, summary or pdf_url"}), 400

    pdf_filename = os.path.basename(pdf_url.replace("/download/", ""))

    conn = sqlite3.connect(DB_PATH)
    try:
        cur = conn.cursor()
        cur.execute(
            """
            INSERT INTO summaries (title, created_at, transcription, key_points, key_decisions, task_assignments, pdf_filename)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            (
                title,
                datetime.datetime.utcnow().isoformat(timespec='seconds') + 'Z',
                transcription,
                summary.get("Key Points", ""),
                summary.get("Key Decisions", ""),
                summary.get("Task Assignments", ""),
                pdf_filename,
            ),
        )
        conn.commit()
        new_id = cur.lastrowid
    finally:
        conn.close()

    return jsonify({"status": "success", "id": new_id})


@app.route('/summaries', methods=['GET'])
def list_summaries():
    """List saved summaries (lightweight)."""
    conn = sqlite3.connect(DB_PATH)
    try:
        cur = conn.cursor()
        cur.execute("SELECT id, title, created_at, pdf_filename FROM summaries ORDER BY id DESC")
        rows = cur.fetchall()
    finally:
        conn.close()
    items = [
        {
            "id": r[0],
            "title": r[1],
            "created_at": r[2],
            "pdf_url": f"/download/{r[3]}",
        }
        for r in rows
    ]
    return jsonify({"items": items})


@app.route('/summaries/<int:item_id>', methods=['GET'])
def get_summary(item_id: int):
    """Fetch a saved summary with full details."""
    conn = sqlite3.connect(DB_PATH)
    try:
        cur = conn.cursor()
        cur.execute(
            "SELECT id, title, created_at, transcription, key_points, key_decisions, task_assignments, pdf_filename FROM summaries WHERE id = ?",
            (item_id,),
        )
        row = cur.fetchone()
    finally:
        conn.close()
    if not row:
        return jsonify({"error": "Not found"}), 404
    return jsonify({
        "id": row[0],
        "title": row[1],
        "created_at": row[2],
        "transcription": row[3],
        "summary": {
            "Key Points": row[4],
            "Key Decisions": row[5],
            "Task Assignments": row[6],
        },
        "pdf_url": f"/download/{row[7]}",
    })


@app.route('/upload-to-drive', methods=['POST'])
def upload_to_drive():
    """Upload a generated PDF to Google Drive using a service account.

    Requires environment variable GOOGLE_SERVICE_ACCOUNT_JSON pointing to the JSON key file.
    """
    if not HAS_PYDRIVE2:
        return jsonify({"error": "pydrive2 not installed on server"}), 400

    filename = request.json.get("filename") if request.is_json else request.form.get("filename")
    if not filename:
        return jsonify({"error": "filename is required"}), 400
    pdf_path = os.path.join(SUMMARY_FOLDER, os.path.basename(filename))
    if not os.path.exists(pdf_path):
        return jsonify({"error": "File not found"}), 404

    sa_json = os.environ.get("GOOGLE_SERVICE_ACCOUNT_JSON")
    if not sa_json or not os.path.exists(sa_json):
        return jsonify({"error": "Service account JSON not configured"}), 400

    gauth = GoogleAuth()
    gauth.settings["service_config"] = {"client_json_file_path": sa_json}
    try:
        gauth.ServiceAuth()
        drive = GoogleDrive(gauth)
        gfile = drive.CreateFile({"title": os.path.basename(pdf_path)})
        gfile.SetContentFile(pdf_path)
        gfile.Upload()
        gfile.FetchMetadata(fields='id, webViewLink, webContentLink, title')
        return jsonify({
            "status": "success",
            "id": gfile["id"],
            "title": gfile.get("title"),
            "webViewLink": gfile.get("webViewLink"),
            "webContentLink": gfile.get("webContentLink"),
        })
    except Exception as e:
        return jsonify({"error": str(e)}), 500


# ======================= #
# 6️⃣ RUN SERVER
# ======================= #
if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5000)
