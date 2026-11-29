import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";

const OPTIONS = [
  ["SAY", "Sayısal (SAY)"],
  ["EA", "Eşit ağırlık (EA)"],
  ["SÖZ", "Sözel (SÖZ)"],
  ["DİL", "Dil (DİL)"],
] as const;

/** AYT puan türü: hedefler ve elle AYT girişi bu seçimi kullanır. */
export function ScoreTypeField({ id = "default_score_type", defaultValue }: { id?: string; defaultValue?: string | null }) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>AYT puan türü</Label>
      <NativeSelect id={id} name="default_score_type" defaultValue={defaultValue ?? ""}>
        <option value="">Henüz karar vermedim</option>
        {OPTIONS.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </NativeSelect>
    </div>
  );
}
