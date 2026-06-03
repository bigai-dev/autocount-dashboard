import { ModulePage } from "@/components/ModulePage";
import { MODULES } from "@/lib/modules";

const KEY = "tax-entities";
const cfg = MODULES[KEY];

export default function Page() {
  return <ModulePage moduleKey={KEY} cfg={cfg} />;
}
