import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type { Components } from "react-markdown";

interface MarkdownRendererProps {
  children: string;
  className?: string;
  components?: Components;
}

export function MarkdownRenderer({ children, className, components }: MarkdownRendererProps) {
  return (
    <div className={`prose max-w-none ${className ?? ""}`}>
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
        {children}
      </ReactMarkdown>
    </div>
  );
}
