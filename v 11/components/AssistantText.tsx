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
                className={numbered ? 'list-decimal pl-5' : 'list-disc pl-5'}>
                {items.map((item, j) => <li key={j}>{inline(item.replace(marker, ''))}</li>)}
            </List>);
        } else {
            blocks.push(/^#{1,6}\s/.test(line)
                ? <strong key={i} className="block">{inline(line.replace(/^#+\s+/, ''))}</strong>
                : <p key={i}>{inline(line)}</p>);
        }
    }
    return <div className="space-y-1.5 leading-relaxed [overflow-wrap:anywhere]">{blocks}</div>;
}
