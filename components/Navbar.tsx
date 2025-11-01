"use client"; // 👈 must be the first line in the file!
import Image from 'next/image';
import Link from 'next/link';
import { SignedIn, UserButton } from '@clerk/nextjs';
import { useState } from 'react';

import MobileNav from './MobileNav';
import dynamic from 'next/dynamic';

const SmartVoiceAssistant = dynamic(() => import("./SmartVoice_Assistant"), { ssr: false });

const Navbar = () => {
  return (
    <nav className="flex-between fixed z-50 w-full bg-dark-1 px-6 py-4 lg:px-10">
      <Link href="/" className="flex items-center gap-1">
        <Image
          src="/icons/logo.svg"
          width={32}
          height={32}
          alt="yoom logo"
          className="max-sm:size-10"
        />
        <p className="text-[26px] font-extrabold text-white max-sm:hidden">
          YOOM
        </p>
      </Link>
      <div className="flex-between gap-5">
        <SignedIn>
          <UserButton afterSignOutUrl="/sign-in" />
        </SignedIn>

        <MobileNav />
        <VoicePanel />
      </div>
    </nav>
  );
};

export default Navbar;

const VoicePanel = () => {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative">
      <button
        onClick={() => setOpen((p) => !p)}
        className="rounded-md bg-blue-600 px-3 py-1.5 text-white text-sm hover:bg-blue-500"
      >
        {open ? 'Close Voice' : 'Voice'}
      </button>
      {open && (
        <div className="absolute right-0 mt-2 w-[360px] max-w-[90vw] rounded-md bg-white p-2 shadow-xl">
          <SmartVoiceAssistant />
        </div>
      )}
    </div>
  );
};
