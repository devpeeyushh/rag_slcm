import { useId, type ReactNode } from 'react';

export interface TableColumn<T> {
  key: string;
  header: string;
  align?: 'start' | 'end';
  isRowHeader?: boolean;
  render: (row: T) => ReactNode;
}

export interface DataTableProps<T> {
  caption: string;
  showCaption?: boolean;
  rows: T[];
  columns: TableColumn<T>[];
  getRowKey: (row: T) => string;
  getRowClassName?: (row: T) => string;
  emptyMessage?: string;
}

export function DataTable<T>({
  caption,
  showCaption = false,
  rows,
  columns,
  getRowKey,
  getRowClassName,
  emptyMessage = 'No records available.',
}: DataTableProps<T>) {
  const captionId = useId();

  return (
    <div
      tabIndex={0}
      role="region"
      aria-labelledby={captionId}
      className="slcm-table-region"
    >
      <table className="slcm-table">
        <caption
          id={captionId}
          className={
            showCaption
              ? 'border-b border-border-hairline bg-surface px-4 py-3 text-start text-sm font-medium text-ink-primary'
              : 'visually-hidden'
          }
        >
          {caption}
        </caption>
        <thead>
          <tr>
            {columns.map((column) => (
              <th
                key={column.key}
                scope="col"
                className={column.align === 'end' ? '!text-end' : undefined}
              >
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td
                colSpan={columns.length}
                className="py-10 text-center text-sm text-ink-muted"
              >
                {emptyMessage}
              </td>
            </tr>
          ) : (
            rows.map((row) => (
              <tr
                key={getRowKey(row)}
                className={getRowClassName ? getRowClassName(row) : undefined}
              >
                {columns.map((column) =>
                  column.isRowHeader ? (
                    <th
                      key={column.key}
                      scope="row"
                      className="font-medium text-ink-primary"
                    >
                      {column.render(row)}
                    </th>
                  ) : (
                    <td
                      key={column.key}
                      className={
                        column.align === 'end'
                          ? 'text-end text-ink-secondary'
                          : 'text-ink-secondary'
                      }
                    >
                      {column.render(row)}
                    </td>
                  ),
                )}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}

