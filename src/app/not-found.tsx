import { MessageScreen } from "@/components/ui/MessageScreen";
import { PrimaryAction } from "@/components/ui/PrimaryAction";
import { en } from "@/i18n/en";

export default function NotFound() {
  return (
    <MessageScreen
      pose="think"
      title={en.fault.notFoundTitle}
      body={en.fault.notFoundBody}
    >
      <PrimaryAction href="/">{en.fault.home}</PrimaryAction>
    </MessageScreen>
  );
}
