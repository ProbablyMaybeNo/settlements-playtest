import { BracketButton } from "@/components/terminal/BracketButton";
import { Window } from "@/components/terminal/Window";

export const metadata = { title: "ERR 404" };

export default function NotFound() {
  return (
    <Window title="ERR 404 // NODE NOT FOUND" page>
      <BracketButton href="/" primary>
        RETURN TO INTRO
      </BracketButton>
    </Window>
  );
}
