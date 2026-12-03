import type { DocBlock } from '@/content/public/types';

export function DocBlocks({ blocks }: { blocks: DocBlock[] }) {
  return (
    <>
      {blocks.map((block, index) => {
        const key = `${block.type}-${index}`;
        if (block.type === 'p') {
          return (
            <p key={key} className="text-base leading-relaxed text-[var(--color-body)]">
              {block.text}
            </p>
          );
        }
        if (block.type === 'h3') {
          return (
            <h3 key={key} className="pt-2 text-lg font-semibold text-[var(--color-ink)]">
              {block.text}
            </h3>
          );
        }
        if (block.type === 'ul') {
          return (
            <ul key={key} className="list-disc space-y-2 pl-5 text-base leading-relaxed text-[var(--color-body)]">
              {block.items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          );
        }
        if (block.type === 'ol') {
          return (
            <ol key={key} className="list-decimal space-y-2 pl-5 text-base leading-relaxed text-[var(--color-body)]">
              {block.items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ol>
          );
        }
        if (block.type === 'callout') {
          return (
            <aside
              key={key}
              className="rounded-[var(--radius-sm)] bg-[var(--color-surface-soft)] px-4 py-3 text-sm leading-relaxed text-[var(--color-body)]"
            >
              {block.title ? <p className="font-semibold text-[var(--color-ink)]">{block.title}</p> : null}
              <p className={block.title ? 'mt-1' : undefined}>{block.text}</p>
            </aside>
          );
        }
        return (
          <div key={key} className="overflow-x-auto rounded-[var(--radius-sm)] ring-1 ring-[var(--color-border)]">
            <table className="min-w-full border-collapse text-left text-sm">
              <thead className="bg-[var(--color-surface-soft)]">
                <tr>
                  {block.headers.map((h) => (
                    <th key={h} className="px-3 py-2.5 font-semibold text-[var(--color-ink)]">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {block.rows.map((row, ri) => (
                  <tr key={ri} className="border-t border-[var(--color-border)]">
                    {row.map((cell, ci) => (
                      <td key={ci} className="px-3 py-2.5 align-top text-[var(--color-body)]">
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      })}
    </>
  );
}
