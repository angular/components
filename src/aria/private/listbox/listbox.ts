/**
 * @license
 * Copyright Google LLC All Rights Reserved.
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://angular.dev/license
 */

import {_getEventTarget} from '@angular/cdk/platform';
import {OptionPattern} from './option';
import {KeyboardEventManager, Modifier, ClickEventManager} from '../behaviors/event-manager';
import {computed, signal, SignalLike} from '../behaviors/signal-like/signal-like';
import {List, ListInputs} from '../behaviors/list/list';

/** Represents the required inputs for a listbox. */
export type ListboxInputs<V> = ListInputs<OptionPattern<V>, V> & {
  /** A unique identifier for the listbox. */
  id: SignalLike<string>;

  /** Whether the listbox is readonly. */
  readonly: SignalLike<boolean>;
};

/** Controls the state of a listbox. */
export class ListboxPattern<V> {
  readonly listBehavior: List<OptionPattern<V>, V>;

  /** Whether the listbox has been interacted with. */
  readonly hasBeenInteracted = signal(false);

  /** Whether the list is vertically or horizontally oriented. */
  readonly orientation: SignalLike<'vertical' | 'horizontal'>;

  /** Whether the listbox is disabled. */
  readonly disabled = computed(() => this.listBehavior.disabled());

  /** Whether the listbox is readonly. */
  readonly readonly: SignalLike<boolean>;

  /** The tab index of the listbox. */
  readonly tabIndex: SignalLike<-1 | 0> = computed(() => this.listBehavior.tabIndex());

  /** The id of the current active item. */
  readonly activeDescendant = computed(() => this.listBehavior.activeDescendant());

  /** Whether multiple items in the list can be selected at once. */
  multi: SignalLike<boolean>;

  /** The number of items in the listbox. */
  readonly setsize = computed(() => this.inputs.items().length);

  /** Whether the listbox selection follows focus. */
  readonly followFocus = computed(() => this.inputs.selectionMode() === 'follow');

  /** Whether the listbox should wrap. Used to disable wrapping while range selecting. */
  readonly wrap = signal(true);

  /** The key used to navigate to the previous item in the list. */
  readonly prevKey = computed(() => {
    if (this.inputs.orientation() === 'vertical') {
      return 'ArrowUp';
    }
    return this.inputs.textDirection() === 'rtl' ? 'ArrowRight' : 'ArrowLeft';
  });

  /** The key used to navigate to the next item in the list. */
  readonly nextKey = computed(() => {
    if (this.inputs.orientation() === 'vertical') {
      return 'ArrowDown';
    }
    return this.inputs.textDirection() === 'rtl' ? 'ArrowLeft' : 'ArrowRight';
  });

  /** Represents the space key. Does nothing when the user is actively using typeahead. */
  readonly dynamicSpaceKey = computed(() => (this.listBehavior.isTyping() ? '' : ' '));

  /** The regexp used to decide if a key should trigger typeahead. */
  readonly typeaheadRegexp = /^.$/;

  /** The keydown event manager for the listbox. */
  readonly keydown = computed(() => {
    const manager = new KeyboardEventManager();

    if (this.readonly()) {
      return manager
        .on(this.prevKey, () => this.listBehavior.prev(), {ignoreRepeat: false})
        .on(this.nextKey, () => this.listBehavior.next(), {ignoreRepeat: false})
        .on('Home', () => this.listBehavior.first())
        .on('End', () => this.listBehavior.last())
        .on(this.typeaheadRegexp, e => this.listBehavior.search(e.key));
    }

    if (!this.followFocus()) {
      manager
        .on(this.prevKey, () => this.listBehavior.prev(), {ignoreRepeat: false})
        .on(this.nextKey, () => this.listBehavior.next(), {ignoreRepeat: false})
        .on('Home', () => this.listBehavior.first())
        .on('End', () => this.listBehavior.last())
        .on(this.typeaheadRegexp, e => this.listBehavior.search(e.key));
    }

    if (this.followFocus()) {
      manager
        .on(this.prevKey, () => this.listBehavior.prev({selectOne: true}), {ignoreRepeat: false})
        .on(this.nextKey, () => this.listBehavior.next({selectOne: true}), {ignoreRepeat: false})
        .on('Home', () => this.listBehavior.first({selectOne: true}))
        .on('End', () => this.listBehavior.last({selectOne: true}))
        .on(this.typeaheadRegexp, e => this.listBehavior.search(e.key, {selectOne: true}));
    }

    if (this.inputs.multi()) {
      manager
        .on(Modifier.Any, 'Shift', () => this.listBehavior.anchor(this.listBehavior.activeIndex()))
        .on(Modifier.Shift, this.prevKey, () => this.listBehavior.prev({selectRange: true}), {
          ignoreRepeat: false,
        })
        .on(Modifier.Shift, this.nextKey, () => this.listBehavior.next({selectRange: true}), {
          ignoreRepeat: false,
        })
        .on([Modifier.Ctrl | Modifier.Shift, Modifier.Meta | Modifier.Shift], 'Home', () =>
          this.listBehavior.first({selectRange: true, anchor: false}),
        )
        .on([Modifier.Ctrl | Modifier.Shift, Modifier.Meta | Modifier.Shift], 'End', () =>
          this.listBehavior.last({selectRange: true, anchor: false}),
        )
        .on(Modifier.Shift, 'Enter', () =>
          this.listBehavior.updateSelection({selectRange: true, anchor: false}),
        )
        .on(Modifier.Shift, this.dynamicSpaceKey, () =>
          this.listBehavior.updateSelection({selectRange: true, anchor: false}),
        );
    }

    if (!this.followFocus() && this.inputs.multi()) {
      manager
        .on(this.dynamicSpaceKey, () => this.listBehavior.toggle())
        .on('Enter', () => this.listBehavior.toggle())
        .on([Modifier.Ctrl, Modifier.Meta], 'A', () => this.listBehavior.toggleAll());
    }

    if (!this.followFocus() && !this.inputs.multi()) {
      manager.on(this.dynamicSpaceKey, () => this.listBehavior.toggleOne());
      manager.on('Enter', () => this.listBehavior.toggleOne());
    }

    if (this.inputs.multi() && this.followFocus()) {
      manager
        .on([Modifier.Ctrl, Modifier.Meta], this.prevKey, () => this.listBehavior.prev(), {
          ignoreRepeat: false,
        })
        .on([Modifier.Ctrl, Modifier.Meta], this.nextKey, () => this.listBehavior.next(), {
          ignoreRepeat: false,
        })
        .on([Modifier.Ctrl, Modifier.Meta], ' ', () => this.listBehavior.toggle())
        .on([Modifier.Ctrl, Modifier.Meta], 'Enter', () => this.listBehavior.toggle())
        .on([Modifier.Ctrl, Modifier.Meta], 'Home', () => this.listBehavior.first())
        .on([Modifier.Ctrl, Modifier.Meta], 'End', () => this.listBehavior.last())
        .on([Modifier.Ctrl, Modifier.Meta], 'A', () => {
          this.listBehavior.toggleAll();
          this.listBehavior.select(); // Ensure the currect option remains selected.
        });
    }

    return manager;
  });

  /** The click event manager for the listbox. */
  readonly clickManager = computed(() => {
    const manager = new ClickEventManager<PointerEvent>();

    if (this.readonly()) {
      return manager.on(e => this.listBehavior.goto(this._getItem(e)!));
    }

    if (this.multi()) {
      manager.on(Modifier.Shift, e =>
        this.listBehavior.goto(this._getItem(e)!, {selectRange: true}),
      );
    }

    if (!this.multi() && this.followFocus()) {
      return manager.on(e => this.listBehavior.goto(this._getItem(e)!, {selectOne: true}));
    }

    if (!this.multi() && !this.followFocus()) {
      return manager.on(e => this.listBehavior.goto(this._getItem(e)!, {toggle: true}));
    }

    if (this.multi() && this.followFocus()) {
      return manager
        .on(e => this.listBehavior.goto(this._getItem(e)!, {selectOne: true}))
        .on([Modifier.Ctrl, Modifier.Meta], e =>
          this.listBehavior.goto(this._getItem(e)!, {toggle: true}),
        );
    }

    if (this.multi() && !this.followFocus()) {
      return manager.on(e => this.listBehavior.goto(this._getItem(e)!, {toggle: true}));
    }

    return manager;
  });

  constructor(readonly inputs: ListboxInputs<V>) {
    this.readonly = inputs.readonly;
    this.orientation = inputs.orientation;
    this.multi = inputs.multi;
    this.listBehavior = new List(inputs);
  }

  /** Returns a set of violations */
  validate(): string[] {
    const violations: string[] = [];

    if (!this.inputs.multi() && this.inputs.value().length > 1) {
      violations.push(
        `A single-select listbox should not have multiple selected options. Selected options: ${this.inputs.value().join(', ')}`,
      );
    }

    const values = this.inputs.items().map(o => o.value());
    const duplicates = values.filter((val, idx) => values.indexOf(val) !== idx);
    if (duplicates.length > 0) {
      violations.push(`Duplicate option value '${duplicates[0]}' detected inside ngListbox.`);
    }

    const ids = this.inputs.items().map(o => o.id());
    const duplicateIds = ids.filter((id, idx) => ids.indexOf(id) !== idx);
    if (duplicateIds.length > 0) {
      violations.push(`Duplicate option ID '${duplicateIds[0]}' detected inside ngListbox.`);
    }

    return violations;
  }

  /** Handles keydown events for the listbox. */
  onKeydown(event: KeyboardEvent) {
    if (!this.disabled()) {
      this.hasBeenInteracted.set(true);
      this.keydown().handle(event);
    }
  }

  onClick(event: PointerEvent) {
    if (!this.disabled()) {
      this.hasBeenInteracted.set(true);
      this.clickManager().handle(event);
    }
  }

  onFocusIn(event?: FocusEvent) {
    this.hasBeenInteracted.set(true);

    if (event) {
      this.listBehavior.sync(this._getItem(event));
    }
  }

  /**
   * Sets the listbox to it's default initial state.
   *
   * Sets the active index of the listbox to the first focusable selected
   * item if one exists. Otherwise, sets focus to the first focusable item.
   *
   * This method should be called once the listbox and it's options are properly initialized,
   * meaning the ListboxPattern and OptionPatterns should have references to each other before this
   * is called.
   */
  setDefaultState() {
    let firstItem: OptionPattern<V> | null = null;

    for (const item of this.inputs.items()) {
      if (this.listBehavior.isFocusable(item)) {
        if (!firstItem) {
          firstItem = item;
        }
        if (item.selected()) {
          this.inputs.activeItem.set(item);
          return;
        }
      }
    }

    if (firstItem) {
      this.inputs.activeItem.set(firstItem);
      if (this.followFocus()) {
        this.listBehavior.select();
      }
    }
  }

  /**
   * Sets the default active state of the listbox before receiving interaction for the first time.
   */
  setDefaultStateEffect(): void {
    if (this.hasBeenInteracted()) return;

    this.setDefaultState();
  }

  protected _getItem(e: Event) {
    const target = _getEventTarget(e);
    if (!(target instanceof Element)) {
      return;
    }

    const element = target.closest('[role="option"]');
    return element ? this.inputs.items().find(i => i.element() === element) : undefined;
  }
}
