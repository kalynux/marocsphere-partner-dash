import { Directive, ElementRef, inject } from '@angular/core';

const ROLES: Record<string, string> = { TABLE: 'table', THEAD: 'rowgroup', TBODY: 'rowgroup', TR: 'row', TH: 'columnheader', TD: 'cell' };

/**
 * Says in words what each part of a table is. In a narrow `table-card` (styles.css) the rows are laid out as
 * stacked items, and a browser may then stop announcing a table, its rows and its columns.
 */
@Directive({ selector: 'table, thead, tbody, tr, th, td', host: { '[attr.role]': 'role' } })
export class TableRoles {
  protected readonly role = ROLES[inject<ElementRef<HTMLElement>>(ElementRef).nativeElement.tagName];
}
