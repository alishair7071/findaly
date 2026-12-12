export const Alert = ({ text }: { text: string }) =>
  text ? (
    <p role="alert" className="rounded-lg border border-bad/30 bg-bad/5 px-4 py-3 font-medium text-bad">
      {text}
    </p>
  ) : null;
