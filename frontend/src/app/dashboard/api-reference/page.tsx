import ApiReferenceContent from '@/components/docs/ApiReferenceContent';

export default function ApiReferencePage() {
  return (
    <div role="region" aria-label="API reference scroll area" tabIndex={0} className="chat-scrollbar min-h-0 flex-1 w-full min-w-0 overflow-y-auto overflow-x-hidden">
      <ApiReferenceContent />
    </div>
  );
}
