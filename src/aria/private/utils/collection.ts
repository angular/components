/**
 * @license
 * Copyright Google LLC All Rights Reserved.
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://angular.dev/license
 */

import {computed, signal, Signal} from '@angular/core';
import {sortDirectives, HasElement} from './element';

/**
 * A collection that lazily sorts its items based on their DOM position.
 * It uses manual registration and updates its order when items are added/removed
 * or when structural DOM changes are detected via MutationObserver.
 *
 * TODO(ok7sai): replace Mutation Observer with internal API.
 */
export class SortedCollection<T extends HasElement> {
  private readonly _items = new Set<T>();
  private readonly _version = signal(0);
  private _observer?: MutationObserver;

  readonly orderedItems: Signal<T[]> = computed(
    () => {
      this._version();
      return this._getSortedItems();
    },
    {
      equal: (a, b) => a.length === b.length && a.every((item, i) => item === b[i]),
    },
  );

  register(item: T) {
    if (!this._items.has(item)) {
      this._items.add(item);
      this._version.update(v => v + 1);
    }
  }

  unregister(item: T) {
    if (this._items.has(item)) {
      this._items.delete(item);
      this._version.update(v => v + 1);
    }
  }

  startObserving(element: HTMLElement) {
    this.stopObserving();
    this._observer = new MutationObserver(mutations => {
      const hasStructuralChange = mutations.some(m => m.addedNodes.length || m.removedNodes.length);

      if (hasStructuralChange) {
        this._version.update(v => v + 1);
      }
    });

    this._observer.observe(element, {childList: true, subtree: true, attributes: false});
  }

  stopObserving() {
    this._observer?.disconnect();
    this._observer = undefined;
  }

  private _getSortedItems() {
    return Array.from(this._items).sort(sortDirectives);
  }
}
