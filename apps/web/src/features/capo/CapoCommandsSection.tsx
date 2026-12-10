import { Terminal } from "lucide-react";
import { CapoSection } from "./CapoSection";
import { capoCommands, capoOtherSkills } from "./capo.content";

const labelClass = "text-xs font-semibold uppercase tracking-wider text-muted-foreground";

export function CapoCommandsSection() {
  return (
    <CapoSection icon={Terminal} title="The ten commands">
      <table className="glass-card w-full border-separate border-spacing-0 text-left">
        <thead>
          <tr>
            <th scope="col" className={`w-[36%] border-b border-border px-4 py-3.5 ${labelClass}`}>
              Command
            </th>
            <th scope="col" className={`border-b border-border px-4 py-3.5 ${labelClass}`}>
              What it does
            </th>
          </tr>
        </thead>
        <tbody className="[&_tr:last-child>*]:border-b-0">
          {capoCommands.map(({ command, description }) => (
            <tr key={command}>
              <th
                scope="row"
                className="border-b border-border px-4 py-3.5 align-top font-mono text-sm font-normal break-words text-terminal"
              >
                {command}
              </th>
              <td className="border-b border-border px-4 py-3.5 align-top text-foreground/90">{description}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="flex flex-col gap-3">
        <h3 className={labelClass}>Other skills, called by these or used alone</h3>
        <ul className="flex flex-wrap gap-2 font-mono text-sm">
          {capoOtherSkills.map((skill) => (
            <li key={skill} className="rounded-full bg-secondary px-3.5 py-1.5 text-secondary-foreground">
              {skill}
            </li>
          ))}
        </ul>
      </div>
    </CapoSection>
  );
}
