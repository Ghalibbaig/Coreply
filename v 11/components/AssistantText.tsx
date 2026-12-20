import React from 'react';

function inline(text: string) {
    return text.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\(https?:\/\/[^\s)]+\))/gi).map((part, index) => {
        if (part.startsWith('**') && part.endsWith('**')) return <strong key={index}>{part.slice(2, -2)}</strong>;
        const link = part.match(/^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/i);
        return link ? <a key={index} href={link[2]} className="underline" target="_blank" rel="noopener noreferrer">{link[1]}</a> : part;
    });
}

export function AssistantText({ text }: { text: string }) {
    const lines = text.split(/\r?\n/);
    const blocks: React.ReactNode[] = [];
    for (let i = 0; i < lines.length;) {
        const line = lines[i++].trim();
        if (!line) continue;
        const ordered = /^\d+[.)]\s+/;
        const bullet = /^[-*•]\s+/;
        if (ordered.test(line) || bullet.test(line)) {
            const numbered = ordered.test(line);
            const marker = numbered ? ordered : bullet;
            const List = numbered ? 'ol' : 'ul';
            const items = [line];
            while (i < lines.length && marker.test(lines[i].trim())) items.push(lines[i++].trim());
            blocks.push(<List key={i} start={numbered ? parseInt(line, 10) : undefined}
                className={numbered ? 'my-2 space-y-1.5 list-decimal pl-5 marker:font-bold marker:text-primary-500' : 'my-2 space-y-1.5 list-disc pl-5 marker:text-primary-500'}>
                {items.map((item, j) => <li key={j} className="pl-1">{inline(item.replace(marker, ''))}</li>)}
            </List>);
        } else {
            const heading = line.match(/^#{1,6}\s+/);
            blocks.push(heading
                ? <h4 key={i} className="mt-3 mb-1 text-[13px] font-black leading-snug text-gray-900 first:mt-0 dark:text-white">{inline(line.replace(/^#+\s+/, ''))}</h4>
                : <p key={i} className="text-[13px] leading-[1.65] text-gray-700 dark:text-gray-200">{inline(line)}</p>);
        }
    }
    return <div className="space-y-1 leading-relaxed [overflow-wrap:anywhere]">{blocks}</div>;
}
