import { useId, useState } from "react";
import { useAction } from "../hooks/useAction";
import { saveOrRevert } from "../saveOrRevert";
import { errorBox, muted } from "./styles";

type Props = {
  label: string;
  description: string;
  isOn: boolean;
  onSave: (isOn: boolean) => Promise<unknown>;
};

/** Interrupteur enregistré dès le clic. */
export function PreferenceSwitch({ label, description, isOn, onSave }: Props) {
  const [checked, setChecked] = useState(isOn);
  const { busy, error, run } = useAction();
  const id = useId();

  const toggle = () => {
    // Pas de `disabled` pendant l'enregistrement : le focus du clavier serait perdu.
    if (!busy) run(() => saveOrRevert(!checked, setChecked, onSave));
  };

  return (
    <div className="grid gap-2">
      <div className="flex items-center justify-between gap-4">
        <div>
          <p id={`${id}-label`} className="font-bold">
            {label}
          </p>
          <p id={`${id}-description`} className={muted}>
            {description}
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={checked}
          aria-labelledby={`${id}-label`}
          aria-describedby={`${id}-description`}
          className="flex min-h-11 shrink-0 cursor-pointer items-center"
          onClick={toggle}
        >
          <span
            className={`flex h-7 w-12 items-center rounded-full p-1 ${checked ? "justify-end bg-[#2f5190]" : "justify-start bg-[#7b869e]"}`}
          >
            <span className="size-5 rounded-full bg-white" />
          </span>
        </button>
      </div>
      {error && (
        <p role="alert" className={errorBox}>
          {error}
        </p>
      )}
    </div>
  );
}
