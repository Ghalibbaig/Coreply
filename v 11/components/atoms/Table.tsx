import React from 'react';

type TableElementProps<T extends HTMLElement> = React.HTMLAttributes<T>;

export const Table: React.FC<TableElementProps<HTMLTableElement>> = ({ className = '', ...props }) => (
  <div className="w-full overflow-x-auto rounded-lg border border-border-default">
    <table className={['w-full border-collapse text-left text-sm', className].join(' ')} {...props} />
  </div>
);

export const TableHeader: React.FC<TableElementProps<HTMLTableSectionElement>> = ({ className = '', ...props }) => (
  <thead className={['bg-bg-subtle text-xs font-semibold text-fg-secondary', className].join(' ')} {...props} />
);

export const TableBody: React.FC<TableElementProps<HTMLTableSectionElement>> = ({ className = '', ...props }) => (
  <tbody className={['divide-y divide-border-default', className].join(' ')} {...props} />
);

export const TableRow: React.FC<TableElementProps<HTMLTableRowElement>> = ({ className = '', ...props }) => (
  <tr className={['transition-colors hover:bg-bg-subtle/70', className].join(' ')} {...props} />
);

export const TableHead: React.FC<TableElementProps<HTMLTableCellElement>> = ({ className = '', ...props }) => (
  <th className={['whitespace-nowrap px-4 py-3 font-semibold', className].join(' ')} scope="col" {...props} />
);

export const TableCell: React.FC<TableElementProps<HTMLTableCellElement>> = ({ className = '', ...props }) => (
  <td className={['px-4 py-3 align-middle text-fg-primary', className].join(' ')} {...props} />
);

export const TableCaption: React.FC<TableElementProps<HTMLTableCaptionElement>> = ({ className = '', ...props }) => (
  <caption className={['px-4 py-3 text-left text-xs text-fg-muted', className].join(' ')} {...props} />
);
