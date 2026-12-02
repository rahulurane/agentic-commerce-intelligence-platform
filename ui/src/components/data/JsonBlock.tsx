import CopyButton from "../ui/CopyButton";

interface Props {
  /** Heading, e.g. "POST /v1/checkout request body". */
  title: string;
  data: unknown;
  /** Used in the copy button's accessible name. */
  what: string;
}

/** Pretty-printed JSON with a copy button. Always visible, never collapsed. */
export default function JsonBlock({ title, data, what }: Props) {
  const text = JSON.stringify(data, null, 2);
  return (
    <div className="json-block">
      <div className="json-block__head">
        <h4>{title}</h4>
        <CopyButton text={text} what={what} />
      </div>
      <pre className="json-block__pre" tabIndex={0} aria-label={title}>
        {text}
      </pre>
    </div>
  );
}
