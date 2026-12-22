import { MessageScreen } from "@/components/ui/MessageScreen";
import { PrimaryAction } from "@/components/ui/PrimaryAction";
import { en } from "@/i18n/en";

/** Expired, unpublished or never-existing link (FR-31b). */
export default function NotFound() {
  return (
    <MessageScreen
      color="view"
      pose="sleep"
      title={en.view.unavailableTitle}
      body={en.view.unavailableBody}
    >
      <PrimaryAction href="/">{en.view.splitYourOwn}</PrimaryAction>
    </MessageScreen>
  );
}
