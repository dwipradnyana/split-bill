"use client";

import { MessageScreen } from "@/components/ui/MessageScreen";
import { PrimaryAction } from "@/components/ui/PrimaryAction";
import { en } from "@/i18n/en";

/** Last-resort screen for an unexpected error, so people never see a blank page. */
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <MessageScreen
      pose="think"
      title={en.fault.title}
      body={en.fault.body}
      alert
    >
      <PrimaryAction onClick={reset}>{en.fault.retry}</PrimaryAction>
      <PrimaryAction second href="/">
        {en.fault.home}
      </PrimaryAction>
    </MessageScreen>
  );
}
