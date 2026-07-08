/**
 * Renders structured grammar blocks (pure data) as React elements.
 *
 * Replaces the old `dangerouslySetInnerHTML` approach. The container
 * preserves the same Tailwind prose styling so the visual output is
 * identical.
 */

import type {
  Block,
  TextNode,
  TextMark,
  ParagraphBlock,
  HeadingBlock,
  ListBlock,
  TableBlock,
} from "./grammar-types";

/** Render a single inline text node, wrapping it in the appropriate elements for its marks. */
function InlineText({ node }: { node: TextNode }) {
  let content: React.ReactNode = node.text;
  const marks = node.marks ?? [];

  // Apply marks in a fixed order (innermost first matches HTML nesting order)
  for (const mark of marks) {
    switch (mark as TextMark) {
      case "strong":
        content = <strong>{content}</strong>;
        break;
      case "em":
        content = <em>{content}</em>;
        break;
      case "rtl":
        content = <span dir="rtl">{content}</span>;
        break;
      case "code":
        content = <code>{content}</code>;
        break;
    }
  }
  return <>{content}</>;
}

/** Render an array of inline text nodes. */
function InlineTexts({ nodes }: { nodes: TextNode[] }) {
  return (
    <>
      {nodes.map((node, i) => (
        <InlineText key={i} node={node} />
      ))}
    </>
  );
}

function Paragraph({ block }: { block: ParagraphBlock }) {
  return (
    <p>
      <InlineTexts nodes={block.children} />
    </p>
  );
}

function Heading({ block }: { block: HeadingBlock }) {
  return (
    <h4>
      <InlineTexts nodes={block.children} />
    </h4>
  );
}

function List({ block }: { block: ListBlock }) {
  return (
    <ul>
      {block.items.map((item, i) => (
        <li key={i}>
          <InlineTexts nodes={item} />
        </li>
      ))}
    </ul>
  );
}

function Table({ block }: { block: TableBlock }) {
  return (
    <table>
      {block.headers.length > 0 && (
        <thead>
          <tr>
            {block.headers.map((cell, i) => (
              <th key={i}>
                <InlineTexts nodes={cell} />
              </th>
            ))}
          </tr>
        </thead>
      )}
      <tbody>
        {block.rows.map((row, i) => (
          <tr key={i}>
            {row.map((cell, j) => (
              <td key={j}>
                <InlineTexts nodes={cell} />
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

const BLOCK_RENDERERS: Record<Block["type"], (props: { block: Block }) => React.ReactNode> = {
  paragraph: ({ block }) => <Paragraph block={block as ParagraphBlock} />,
  heading: ({ block }) => <Heading block={block as HeadingBlock} />,
  list: ({ block }) => <List block={block as ListBlock} />,
  table: ({ block }) => <Table block={block as TableBlock} />,
};

/**
 * Container that renders a list of blocks with prose styling.
 *
 * The className is intentionally identical to the old
 * `dangerouslySetInnerHTML` container so all the `[&_p]`, `[&_h4]`,
 * `[&_table]`, etc. descendant selectors continue to apply.
 */
export function GrammarContent({ blocks }: { blocks: Block[] }) {
  return (
    <div
      className="prose prose-gray max-w-none text-gray-700 leading-relaxed
        [&_p]:mb-3
        [&_h4]:mt-5 [&_h4]:mb-2 [&_h4]:text-lg [&_h4]:font-semibold [&_h4]:text-gray-700
        [&_table]:w-full [&_table]:border-collapse [&_table]:mb-4
        [&_th]:border [&_th]:border-gray-300 [&_th]:bg-gray-50 [&_th]:px-3 [&_th]:py-2 [&_th]:text-left [&_th]:text-sm [&_th]:font-semibold
        [&_td]:border [&_td]:border-gray-300 [&_td]:px-3 [&_td]:py-2 [&_td]:text-sm
        [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:mb-3 [&_ul]:space-y-1
        [&_li]:text-gray-700
        [&_strong]:font-semibold [&_strong]:text-gray-800
        [&_em]:italic
        [&_code]:bg-gray-100 [&_code]:px-1 [&_code]:py-0.5 [&_code]:rounded [&_code]:text-sm [&_code]:font-mono
        [&_[dir=rtl]]:text-right
      "
    >
      {blocks.map((block, i) => {
        const renderer = BLOCK_RENDERERS[block.type];
        return <div key={i}>{renderer({ block })}</div>;
      })}
    </div>
  );
}
