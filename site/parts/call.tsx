import type { FunctionPart } from "../plugins.js";

import { Said } from "./code.js";

/** A card of calls: what each does, how it's written, and what it takes. */
export const Calls = ({ calls }: { calls: FunctionPart["calls"] }) => (
  <div className="mt-4 overflow-hidden rounded-card lifted">
    {calls.map((call) => (
      <div key={call.name} className="border-b border-line last:border-0">
        <div className="px-5 pt-4">
          <h3 id={call.name} className="font-mono text-body font-semibold text-ink">{call.name}</h3>
          {call.description && <p className="mt-0.5 max-w-xl text-body text-ink-2"><Said>{call.description}</Said></p>}
        </div>
        <div className="code [&_pre]:pt-2" dangerouslySetInnerHTML={{ __html: call.html }} />
        {call.options.length > 0 && (
          <dl className="grid gap-x-6 gap-y-1.5 border-t border-line px-5 py-3 text-small sm:grid-cols-[11rem_minmax(0,1fr)]">
            {call.options.map((option) => (
              <div key={option.name} className="grid gap-x-6 sm:col-span-2 sm:grid-cols-subgrid">
                <dt className="font-mono text-ink wrap-anywhere">{option.name}{option.initial && <span className="text-ink-3"> = {option.initial}</span>}</dt>
                <dd className="min-w-0 text-ink-2"><code className="font-mono text-caption text-accent-ink wrap-anywhere">{option.type}</code>{option.description && <span className="block">{option.description}</span>}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>
    ))}
  </div>
);
