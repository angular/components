/**
 * @license
 * Copyright Google LLC All Rights Reserved.
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://angular.dev/license
 */

import {signal, WritableSignalLike} from '../behaviors/signal-like/signal-like';
import {ListboxInputs, ListboxPattern} from './listbox';
import {OptionPattern} from './option';
import {createKeyboardEvent} from '@angular/cdk/testing/private';
import {ModifierKeys} from '@angular/cdk/testing';

type TestInputs = ListboxInputs<string>;
type TestOption = OptionPattern<string> & {
  disabled: WritableSignalLike<boolean>;
};
type TestListbox = ListboxPattern<string>;

const a = (mods?: ModifierKeys) => createKeyboardEvent('keydown', 65, 'A', mods);
const up = (mods?: ModifierKeys) => createKeyboardEvent('keydown', 38, 'ArrowUp', mods);
const down = (mods?: ModifierKeys) => createKeyboardEvent('keydown', 40, 'ArrowDown', mods);
const left = (mods?: ModifierKeys) => createKeyboardEvent('keydown', 37, 'ArrowLeft', mods);
const right = (mods?: ModifierKeys) => createKeyboardEvent('keydown', 39, 'ArrowRight', mods);
const home = (mods?: ModifierKeys) => createKeyboardEvent('keydown', 36, 'Home', mods);
const end = (mods?: ModifierKeys) => createKeyboardEvent('keydown', 35, 'End', mods);
const space = (mods?: ModifierKeys) => createKeyboardEvent('keydown', 32, ' ', mods);
const enter = (mods?: ModifierKeys) => createKeyboardEvent('keydown', 13, 'Enter', mods);
const shift = () => createKeyboardEvent('keydown', 16, 'Shift', {shift: true});

describe('Listbox Pattern', () => {
  function getListbox(inputs: Partial<TestInputs> & Pick<TestInputs, 'items'>) {
    return new ListboxPattern({
      id: signal('listbox-1'),
      items: inputs.items,
      value: inputs.value ?? signal([]),
      activeItem: signal(undefined),
      typeaheadDelay: inputs.typeaheadDelay ?? signal(500),
      wrap: inputs.wrap ?? signal(true),
      readonly: inputs.readonly ?? signal(false),
      disabled: inputs.disabled ?? signal(false),
      softDisabled: inputs.softDisabled ?? signal(true),
      multi: inputs.multi ?? signal(false),
      focusMode: inputs.focusMode ?? signal('roving'),
      textDirection: inputs.textDirection ?? signal('ltr'),
      orientation: inputs.orientation ?? signal('vertical'),
      selectionMode: inputs.selectionMode ?? signal('explicit'),
      element: signal(document.createElement('div')),
    });
  }

  function getOptions(listbox: TestListbox, values: string[]): TestOption[] {
    return values.map((val, index) => {
      const element = document.createElement('div');
      element.role = 'option';
      return new OptionPattern({
        value: signal(val),
        id: signal(`option-${index}`),
        disabled: signal(false),
        searchTerm: signal(val),
        listbox: signal(listbox),
        element: signal(element),
      });
    }) as TestOption[];
  }

  function getPatterns(values: string[], inputs: Partial<TestInputs> = {}) {
    const options = signal<TestOption[]>([]);
    const listbox = getListbox({...inputs, items: options});
    options.set(getOptions(listbox, values));
    listbox.inputs.activeItem.set(options()[0]);
    return {listbox, options: options()};
  }

  function getDefaultPatterns(inputs: Partial<TestInputs> = {}) {
    return getPatterns(
      [
        'Apple',
        'Apricot',
        'Banana',
        'Blackberry',
        'Blueberry',
        'Cantaloupe',
        'Cherry',
        'Clementine',
        'Cranberry',
      ],
      inputs,
    );
  }

  describe('Tabindex', () => {
    it('should expose tabIndex signals on listbox and options', () => {
      const {listbox, options} = getDefaultPatterns();

      expect(listbox.tabIndex()).toBe(-1);
      expect(options[0].tabIndex()).toBe(0);
      expect(options[1].tabIndex()).toBe(-1);

      listbox.onKeydown(down());

      expect(options[0].tabIndex()).toBe(-1);
      expect(options[1].tabIndex()).toBe(0);
    });

    it('should set tabindex 0 for listbox in activedescendant mode', () => {
      const {listbox} = getDefaultPatterns({focusMode: signal('activedescendant')});
      expect(listbox.tabIndex()).toBe(0);
    });
  });

  describe('Keyboard Navigation', () => {
    it('should navigate next on ArrowDown', () => {
      const {listbox} = getDefaultPatterns();
      expect(listbox.inputs.activeItem()).toBe(listbox.inputs.items()[0]);
      listbox.onKeydown(down());
      expect(listbox.inputs.activeItem()).toBe(listbox.inputs.items()[1]);
    });

    it('should navigate prev on ArrowUp', () => {
      const {listbox, options} = getDefaultPatterns();
      listbox.inputs.activeItem.set(options[1]);
      expect(listbox.inputs.activeItem()).toBe(listbox.inputs.items()[1]);
      listbox.onKeydown(up());
      expect(listbox.inputs.activeItem()).toBe(listbox.inputs.items()[0]);
    });

    it('should navigate next on ArrowRight (horizontal)', () => {
      const {listbox} = getDefaultPatterns({orientation: signal('horizontal')});
      expect(listbox.inputs.activeItem()).toBe(listbox.inputs.items()[0]);
      listbox.onKeydown(right());
      expect(listbox.inputs.activeItem()).toBe(listbox.inputs.items()[1]);
    });

    it('should navigate prev on ArrowLeft (horizontal)', () => {
      const {listbox, options} = getDefaultPatterns({orientation: signal('horizontal')});
      listbox.inputs.activeItem.set(options[1]);
      expect(listbox.inputs.activeItem()).toBe(listbox.inputs.items()[1]);
      listbox.onKeydown(left());
      expect(listbox.inputs.activeItem()).toBe(listbox.inputs.items()[0]);
    });

    it('should navigate next on ArrowLeft (horizontal & rtl)', () => {
      const {listbox} = getDefaultPatterns({
        textDirection: signal('rtl'),
        orientation: signal('horizontal'),
      });
      expect(listbox.inputs.activeItem()).toBe(listbox.inputs.items()[0]);
      listbox.onKeydown(left());
      expect(listbox.inputs.activeItem()).toBe(listbox.inputs.items()[1]);
    });

    it('should navigate prev on ArrowRight (horizontal & rtl)', () => {
      const {listbox, options} = getDefaultPatterns({
        textDirection: signal('rtl'),
        orientation: signal('horizontal'),
      });
      listbox.inputs.activeItem.set(options[1]);
      expect(listbox.inputs.activeItem()).toBe(listbox.inputs.items()[1]);
      listbox.onKeydown(right());
      expect(listbox.inputs.activeItem()).toBe(listbox.inputs.items()[0]);
    });

    it('should navigate to the first option on Home', () => {
      const {listbox, options} = getDefaultPatterns();
      listbox.inputs.activeItem.set(options[8]);
      expect(listbox.inputs.activeItem()).toBe(listbox.inputs.items()[8]);
      listbox.onKeydown(home());
      expect(listbox.inputs.activeItem()).toBe(listbox.inputs.items()[0]);
    });

    it('should navigate to the last option on End', () => {
      const {listbox} = getDefaultPatterns();
      expect(listbox.inputs.activeItem()).toBe(listbox.inputs.items()[0]);
      listbox.onKeydown(end());
      expect(listbox.inputs.activeItem()).toBe(listbox.inputs.items()[8]);
    });

    it('should be able to navigate in readonly mode', () => {
      const {listbox} = getDefaultPatterns();
      listbox.onKeydown(down());
      expect(listbox.inputs.activeItem()).toBe(listbox.inputs.items()[1]);
      listbox.onKeydown(up());
      expect(listbox.inputs.activeItem()).toBe(listbox.inputs.items()[0]);
      listbox.onKeydown(end());
      expect(listbox.inputs.activeItem()).toBe(listbox.inputs.items()[8]);
      listbox.onKeydown(home());
      expect(listbox.inputs.activeItem()).toBe(listbox.inputs.items()[0]);
    });
  });

  describe('Keyboard Selection', () => {
    describe('follows focus & single select', () => {
      it('should select an option on navigation (follows focus & single select)', () => {
        const {listbox} = getDefaultPatterns({
          value: signal(['Apple']),
          multi: signal(false),
          selectionMode: signal('follow'),
        });

        expect(listbox.inputs.activeItem()).toBe(listbox.inputs.items()[0]);
        expect(listbox.inputs.value()).toEqual(['Apple']);

        listbox.onKeydown(down());
        expect(listbox.inputs.activeItem()).toBe(listbox.inputs.items()[1]);
        expect(listbox.inputs.value()).toEqual(['Apricot']);

        listbox.onKeydown(up());
        expect(listbox.inputs.activeItem()).toBe(listbox.inputs.items()[0]);
        expect(listbox.inputs.value()).toEqual(['Apple']);

        listbox.onKeydown(end());
        expect(listbox.inputs.activeItem()).toBe(listbox.inputs.items()[8]);
        expect(listbox.inputs.value()).toEqual(['Cranberry']);

        listbox.onKeydown(home());
        expect(listbox.inputs.activeItem()).toBe(listbox.inputs.items()[0]);
        expect(listbox.inputs.value()).toEqual(['Apple']);
      });

      it('should not be able to change selection when in readonly mode (follows focus & single select)', () => {
        const {listbox} = getDefaultPatterns({
          value: signal(['Apple']),
          readonly: signal(true),
          multi: signal(false),
          selectionMode: signal('follow'),
        });

        expect(listbox.inputs.activeItem()).toBe(listbox.inputs.items()[0]);
        expect(listbox.inputs.value()).toEqual(['Apple']);

        listbox.onKeydown(down());
        expect(listbox.inputs.activeItem()).toBe(listbox.inputs.items()[1]);
        expect(listbox.inputs.value()).toEqual(['Apple']);
      });
    });

    describe('explicit focus & single select', () => {
      let listbox: TestListbox;

      beforeEach(() => {
        listbox = getDefaultPatterns({
          value: signal([]),
          selectionMode: signal('explicit'),
          multi: signal(false),
        }).listbox;
      });

      it('should select an option on Space (explicit focus & single select)', () => {
        listbox.onKeydown(space());
        expect(listbox.inputs.value()).toEqual(['Apple']);
      });

      it('should select an option on Enter (explicit focus & single select)', () => {
        listbox.onKeydown(enter());
        expect(listbox.inputs.value()).toEqual(['Apple']);
      });

      it('should only allow one selected option', () => {
        listbox.onKeydown(enter());
        listbox.onKeydown(down());
        listbox.onKeydown(enter());
        expect(listbox.inputs.value()).toEqual(['Apricot']);
      });

      it('should not be able to change selection when in readonly mode (explicit focus & single select)', () => {
        const readonly = listbox.inputs.readonly as WritableSignalLike<boolean>;
        readonly.set(true);
        listbox.onKeydown(space());
        expect(listbox.inputs.value()).toEqual([]);

        listbox.onKeydown(down());
        listbox.onKeydown(enter());
        expect(listbox.inputs.value()).toEqual([]);
      });
    });

    describe('explicit focus & multi select', () => {
      let listbox: TestListbox;
      let options: TestOption[];

      beforeEach(() => {
        const patterns = getDefaultPatterns({
          value: signal([]),
          selectionMode: signal('explicit'),
          multi: signal(true),
        });
        listbox = patterns.listbox;
        options = patterns.options;
      });

      it('should select an option on Space (explicit focus & multi select)', () => {
        listbox.onKeydown(space());
        expect(listbox.inputs.value()).toEqual(['Apple']);
      });

      it('should select an option on Enter (explicit focus & multi select)', () => {
        listbox.onKeydown(enter());
        expect(listbox.inputs.value()).toEqual(['Apple']);
      });

      it('should allow multiple selected options', () => {
        listbox.onKeydown(enter());
        listbox.onKeydown(down());
        listbox.onKeydown(enter());
        expect(listbox.inputs.value()).toEqual(['Apple', 'Apricot']);
      });

      it('should select a range of options on Shift + ArrowDown/ArrowUp (explicit focus & multi select)', () => {
        listbox.onKeydown(shift());
        listbox.onKeydown(down({shift: true}));
        expect(listbox.inputs.value()).toEqual(['Apple', 'Apricot']);
        listbox.onKeydown(down({shift: true}));
        expect(listbox.inputs.value()).toEqual(['Apple', 'Apricot', 'Banana']);
        listbox.onKeydown(up({shift: true}));
        expect(listbox.inputs.value()).toEqual(['Apple', 'Apricot']);
        listbox.onKeydown(up({shift: true}));
        expect(listbox.inputs.value()).toEqual(['Apple']);
      });

      it('should not allow wrapping while Shift is held down (explicit focus & multi select)', () => {
        listbox.onKeydown(shift());
        listbox.onKeydown(up({shift: true}));
        expect(listbox.inputs.value()).toEqual([]);
      });

      it('should select a range of options on Shift + Space (or Enter) (explicit focus & multi select)', () => {
        listbox.onKeydown(down());
        listbox.onKeydown(space()); // Apricot
        listbox.onKeydown(down());
        listbox.onKeydown(down());
        listbox.onKeydown(shift());
        listbox.onKeydown(space({shift: true}));
        expect(listbox.inputs.value()).toEqual(['Apricot', 'Banana', 'Blackberry']);
      });

      it('should deselect options outside the range on subsequent on Shift + Space (or Enter) (explicit focus & multi select)', () => {
        listbox.onKeydown(down());
        listbox.onKeydown(down());
        listbox.onKeydown(space());
        expect(listbox.inputs.value()).toEqual(['Banana']);

        listbox.onKeydown(down());
        listbox.onKeydown(down());
        listbox.onKeydown(shift());
        listbox.onKeydown(space({shift: true}));
        expect(listbox.inputs.value()).toEqual(['Banana', 'Blackberry', 'Blueberry']);

        listbox.onKeydown(up());
        listbox.onKeydown(up());
        listbox.onKeydown(up());
        listbox.onKeydown(up());
        listbox.onKeydown(shift());
        listbox.onKeydown(space({shift: true}));
        expect(listbox.inputs.value()).toEqual(['Banana', 'Apricot', 'Apple']);
      });

      it('should select the focused option and all options up to the first option on Ctrl + Shift + Home (explicit focus & multi select)', () => {
        listbox.onKeydown(down());
        listbox.onKeydown(down());
        listbox.onKeydown(down());
        listbox.onKeydown(shift());
        listbox.onKeydown(home({control: true, shift: true}));
        expect(listbox.inputs.value()).toEqual(['Blackberry', 'Banana', 'Apricot', 'Apple']);
      });

      it('should select the focused option and all options down to the last option on Ctrl + Shift + End (explicit focus & multi select)', () => {
        listbox.onKeydown(down());
        listbox.onKeydown(down());
        listbox.onKeydown(down());
        listbox.onKeydown(down());
        listbox.onKeydown(down());
        listbox.onKeydown(shift());
        listbox.onKeydown(end({control: true, shift: true}));
        expect(listbox.inputs.value()).toEqual(['Cantaloupe', 'Cherry', 'Clementine', 'Cranberry']);
      });

      it('should not be able to change selection when in readonly mode (explicit focus & multi select)', () => {
        const readonly = listbox.inputs.readonly as WritableSignalLike<boolean>;
        readonly.set(true);
        listbox.onKeydown(space());
        expect(listbox.inputs.value()).toEqual([]);

        listbox.onKeydown(down());
        listbox.onKeydown(enter());
        expect(listbox.inputs.value()).toEqual([]);

        listbox.onKeydown(shift());
        listbox.onKeydown(up({shift: true}));
        expect(listbox.inputs.value()).toEqual([]);

        listbox.onKeydown(down({shift: true}));
        expect(listbox.inputs.value()).toEqual([]);

        listbox.onKeydown(end({control: true, shift: true}));
        expect(listbox.inputs.value()).toEqual([]);

        listbox.onKeydown(home({control: true, shift: true}));
        expect(listbox.inputs.value()).toEqual([]);
      });

      it('should not change the selected state of disabled options on Shift + ArrowUp / ArrowDown', () => {
        (listbox.inputs.softDisabled as WritableSignalLike<boolean>).set(true);
        options[1].disabled.set(true);
        listbox.onKeydown(shift());
        listbox.onKeydown(down({shift: true}));
        expect(listbox.inputs.value()).toEqual(['Apple']);
        listbox.onKeydown(down({shift: true}));
        expect(listbox.inputs.value()).toEqual(['Apple', 'Banana']);
        listbox.onKeydown(up({shift: true}));
        expect(listbox.inputs.value()).toEqual(['Apple']);
        listbox.onKeydown(up({shift: true}));
        expect(listbox.inputs.value()).toEqual(['Apple']);
      });

      it('should select all options on Ctrl + A', () => {
        expect(listbox.inputs.value()).toEqual([]);
        listbox.onKeydown(a({control: true}));
        expect(listbox.inputs.value()).toEqual([
          'Apple',
          'Apricot',
          'Banana',
          'Blackberry',
          'Blueberry',
          'Cantaloupe',
          'Cherry',
          'Clementine',
          'Cranberry',
        ]);
      });

      it('should deselect all options on Ctrl + A if all options are selected', () => {
        expect(listbox.inputs.value()).toEqual([]);
        listbox.onKeydown(a({control: true}));
        listbox.onKeydown(a({control: true}));
        expect(listbox.inputs.value()).toEqual([]);
      });
    });

    describe('follows focus & multi select', () => {
      let listbox: TestListbox;
      let options: TestOption[];

      beforeEach(() => {
        const patterns = getDefaultPatterns({
          value: signal(['Apple']),
          multi: signal(true),
          selectionMode: signal('follow'),
        });
        listbox = patterns.listbox;
        options = patterns.options;
      });

      it('should select an option on navigation (follows focus & multi select)', () => {
        expect(listbox.inputs.value()).toEqual(['Apple']);
        listbox.onKeydown(down());
        expect(listbox.inputs.value()).toEqual(['Apricot']);
        listbox.onKeydown(up());
        expect(listbox.inputs.value()).toEqual(['Apple']);
        listbox.onKeydown(end());
        expect(listbox.inputs.value()).toEqual(['Cranberry']);
        listbox.onKeydown(home());
        expect(listbox.inputs.value()).toEqual(['Apple']);
      });

      it('should navigate without selecting an option if the Ctrl key is pressed', () => {
        expect(listbox.inputs.value()).toEqual(['Apple']);
        listbox.onKeydown(down({control: true}));
        expect(listbox.inputs.value()).toEqual(['Apple']);
        listbox.onKeydown(up({control: true}));
        expect(listbox.inputs.value()).toEqual(['Apple']);
        listbox.onKeydown(end({control: true}));
        expect(listbox.inputs.value()).toEqual(['Apple']);
        listbox.onKeydown(home({control: true}));
      });

      it('should toggle an options selection state on Ctrl + Space', () => {
        listbox.onKeydown(down({control: true}));
        listbox.onKeydown(down({control: true}));
        listbox.onKeydown(space({control: true}));
        expect(listbox.inputs.value()).toEqual(['Apple', 'Banana']);
      });

      it('should select a range of options on Shift + ArrowDown/ArrowUp (follows focus & multi select)', () => {
        listbox.onKeydown(shift());
        listbox.onKeydown(down({shift: true}));
        expect(listbox.inputs.value()).toEqual(['Apple', 'Apricot']);
        listbox.onKeydown(down({shift: true}));
        expect(listbox.inputs.value()).toEqual(['Apple', 'Apricot', 'Banana']);
        listbox.onKeydown(up({shift: true}));
        expect(listbox.inputs.value()).toEqual(['Apple', 'Apricot']);
        listbox.onKeydown(up({shift: true}));
        expect(listbox.inputs.value()).toEqual(['Apple']);
      });

      it('should not allow wrapping while Shift is held down (follows focus & multi select)', () => {
        listbox.listBehavior.deselectAll();
        listbox.onKeydown(shift());
        listbox.onKeydown(up({shift: true}));
        expect(listbox.inputs.value()).toEqual([]);
      });

      it('should select a range of options on Shift + Space (or Enter) (follows focus & multi select)', () => {
        listbox.onKeydown(down());
        listbox.onKeydown(down({control: true}));
        listbox.onKeydown(down({control: true}));
        listbox.onKeydown(shift());
        listbox.onKeydown(space({shift: true}));
        expect(listbox.inputs.value()).toEqual(['Apricot', 'Banana', 'Blackberry']);
      });

      it('should deselect options outside the range on subsequent on Shift + Space (or Enter) (follows focus & multi select)', () => {
        listbox.onKeydown(down());
        listbox.onKeydown(down());
        expect(listbox.inputs.value()).toEqual(['Banana']);

        listbox.onKeydown(down({control: true}));
        listbox.onKeydown(down({control: true}));
        listbox.onKeydown(shift());
        listbox.onKeydown(space({shift: true}));
        expect(listbox.inputs.value()).toEqual(['Banana', 'Blackberry', 'Blueberry']);

        listbox.onKeydown(up({control: true}));
        listbox.onKeydown(up({control: true}));
        listbox.onKeydown(up({control: true}));
        listbox.onKeydown(up({control: true}));
        listbox.onKeydown(shift());
        listbox.onKeydown(space({shift: true}));
        expect(listbox.inputs.value()).toEqual(['Banana', 'Apricot', 'Apple']);
      });

      it('should select the focused option and all options up to the first option on Ctrl + Shift + Home (follows focus & multi select)', () => {
        listbox.onKeydown(down({control: true}));
        listbox.onKeydown(down({control: true}));
        listbox.onKeydown(down());
        listbox.onKeydown(shift());
        listbox.onKeydown(home({control: true, shift: true}));
        expect(listbox.inputs.value()).toEqual(['Blackberry', 'Banana', 'Apricot', 'Apple']);
      });

      it('should select the focused option and all options down to the last option on Ctrl + Shift + End (follows focus & multi select)', () => {
        listbox.onKeydown(down({control: true}));
        listbox.onKeydown(down({control: true}));
        listbox.onKeydown(down({control: true}));
        listbox.onKeydown(down({control: true}));
        listbox.onKeydown(down());
        listbox.onKeydown(shift());
        listbox.onKeydown(end({control: true, shift: true}));
        expect(listbox.inputs.value()).toEqual(['Cantaloupe', 'Cherry', 'Clementine', 'Cranberry']);
      });

      it('should not be able to change selection when in readonly mode (follows focus & multi select)', () => {
        const readonly = listbox.inputs.readonly as WritableSignalLike<boolean>;
        readonly.set(true);
        listbox.onKeydown(down());
        expect(listbox.inputs.value()).toEqual(['Apple']);

        listbox.onKeydown(up());
        expect(listbox.inputs.value()).toEqual(['Apple']);

        listbox.onKeydown(space({control: true}));
        expect(listbox.inputs.value()).toEqual(['Apple']);
      });

      it('should not select disabled options', () => {
        options[2].disabled.set(true);
        (listbox.inputs.softDisabled as WritableSignalLike<boolean>).set(true);
        expect(listbox.inputs.value()).toEqual(['Apple']);
        listbox.onKeydown(down());
        expect(listbox.inputs.value()).toEqual(['Apricot']);
        listbox.onKeydown(down());
        expect(listbox.inputs.value()).toEqual(['Apricot']);
        listbox.onKeydown(down());
        expect(listbox.inputs.value()).toEqual(['Blackberry']);
      });

      it('should deselect all except one option on Ctrl + A if all options are selected', () => {
        listbox.onKeydown(a({control: true}));
        listbox.onKeydown(a({control: true}));
        expect(listbox.inputs.value()).toEqual(['Apple']);
      });
    });
  });

  describe('Pointer Events', () => {
    function click(options: TestOption[], index: number, mods?: ModifierKeys) {
      return {
        target: options[index].element(),
        shiftKey: mods?.shift,
        ctrlKey: mods?.control,
        metaKey: mods?.meta,
        detail: 1,
        pointerType: 'mouse',
        clientX: 1,
        clientY: 1,
      } as unknown as PointerEvent;
    }

    describe('follows focus & single select', () => {
      it('should select a single option on click (follows focus & single select)', () => {
        const {listbox, options} = getDefaultPatterns({
          multi: signal(false),
          selectionMode: signal('follow'),
        });
        listbox.onClick(click(options, 0));
        expect(listbox.inputs.value()).toEqual(['Apple']);
      });
    });

    describe('explicit focus & single select', () => {
      it('should select an unselected option on click (explicit focus & single select)', () => {
        const {listbox, options} = getDefaultPatterns({
          multi: signal(false),
          selectionMode: signal('explicit'),
        });
        listbox.onClick(click(options, 0));
        expect(listbox.inputs.value()).toEqual(['Apple']);
      });

      it('should deselect a selected option on click (explicit focus & single select)', () => {
        const {listbox, options} = getDefaultPatterns({
          multi: signal(false),
          value: signal(['Apple']),
          selectionMode: signal('explicit'),
        });
        listbox.onClick(click(options, 0));
        expect(listbox.inputs.value()).toEqual([]);
      });
    });

    describe('explicit focus & multi select', () => {
      it('should select an unselected option on click (explicit focus & multi select)', () => {
        const {listbox, options} = getDefaultPatterns({
          multi: signal(true),
          selectionMode: signal('explicit'),
        });
        listbox.onClick(click(options, 0));
        expect(listbox.inputs.value()).toEqual(['Apple']);
      });

      it('should deselect a selected option on click (explicit focus & multi select)', () => {
        const {listbox, options} = getDefaultPatterns({
          multi: signal(true),
          value: signal(['Apple']),
          selectionMode: signal('explicit'),
        });
        listbox.onClick(click(options, 0));
        expect(listbox.inputs.value()).toEqual([]);
      });

      it('should select options from anchor on shift + click', () => {
        const {listbox, options} = getDefaultPatterns({
          multi: signal(true),
          selectionMode: signal('explicit'),
        });
        listbox.onClick(click(options, 2));
        listbox.onKeydown(shift());
        listbox.onClick(click(options, 5, {shift: true}));
        expect(listbox.inputs.value()).toEqual(['Banana', 'Blackberry', 'Blueberry', 'Cantaloupe']);
      });

      it('should deselect options outside the range on subsequent shift + clicks (explicit focus & multi select)', () => {
        const {listbox, options} = getDefaultPatterns({
          multi: signal(true),
          selectionMode: signal('explicit'),
        });
        listbox.onClick(click(options, 2));
        listbox.onKeydown(shift());
        listbox.onClick(click(options, 5, {shift: true}));
        expect(listbox.inputs.value()).toEqual(['Banana', 'Blackberry', 'Blueberry', 'Cantaloupe']);
        listbox.onClick(click(options, 0, {shift: true}));
        expect(listbox.inputs.value()).toEqual(['Banana', 'Apricot', 'Apple']);
      });
    });

    describe('follows focus & multi select', () => {
      it('should select a single option on click (follows focus & multi select)', () => {
        const {listbox, options} = getDefaultPatterns({
          multi: signal(true),
          selectionMode: signal('follow'),
        });
        listbox.onClick(click(options, 0));
        expect(listbox.inputs.value()).toEqual(['Apple']);
        listbox.onClick(click(options, 1));
        expect(listbox.inputs.value()).toEqual(['Apricot']);
        listbox.onClick(click(options, 2));
        expect(listbox.inputs.value()).toEqual(['Banana']);
      });

      it('should select an unselected option on ctrl + click', () => {
        const {listbox, options} = getDefaultPatterns({
          multi: signal(true),
          selectionMode: signal('follow'),
        });
        listbox.onClick(click(options, 0));
        expect(listbox.inputs.value()).toEqual(['Apple']);
        listbox.onClick(click(options, 1, {control: true}));
        expect(listbox.inputs.value()).toEqual(['Apple', 'Apricot']);
        listbox.onClick(click(options, 2, {control: true}));
        expect(listbox.inputs.value()).toEqual(['Apple', 'Apricot', 'Banana']);
      });

      it('should deselect a selected option on ctrl + click', () => {
        const {listbox, options} = getDefaultPatterns({
          multi: signal(true),
          selectionMode: signal('follow'),
        });
        listbox.onClick(click(options, 0));
        expect(listbox.inputs.value()).toEqual(['Apple']);
        listbox.onClick(click(options, 0, {control: true}));
        expect(listbox.inputs.value()).toEqual([]);
      });

      it('should toggle an option on meta + click', () => {
        const {listbox, options} = getDefaultPatterns({
          multi: signal(true),
          selectionMode: signal('follow'),
        });
        listbox.onClick(click(options, 0));
        expect(listbox.inputs.value()).toEqual(['Apple']);
        listbox.onClick(click(options, 1, {meta: true}));
        expect(listbox.inputs.value()).toEqual(['Apple', 'Apricot']);
        listbox.onClick(click(options, 0, {meta: true}));
        expect(listbox.inputs.value()).toEqual(['Apricot']);
      });

      it('should select a range of options on shift + click', () => {
        const {listbox, options} = getDefaultPatterns({
          multi: signal(true),
          selectionMode: signal('follow'),
        });
        listbox.onClick(click(options, 2));
        listbox.onKeydown(shift());
        listbox.onClick(click(options, 5, {shift: true}));
        expect(listbox.inputs.value()).toEqual(['Banana', 'Blackberry', 'Blueberry', 'Cantaloupe']);
      });

      it('should deselect options outside the range on subsequent shift + clicks (follows focus & multi select)', () => {
        const {listbox, options} = getDefaultPatterns({
          multi: signal(true),
          selectionMode: signal('follow'),
        });
        listbox.onClick(click(options, 2));
        listbox.onKeydown(shift());
        listbox.onClick(click(options, 5, {shift: true}));
        expect(listbox.inputs.value()).toEqual(['Banana', 'Blackberry', 'Blueberry', 'Cantaloupe']);
        listbox.onClick(click(options, 0, {shift: true}));
        expect(listbox.inputs.value()).toEqual(['Banana', 'Apricot', 'Apple']);
      });

      it('should select a range up to but not including a disabled option on shift + click', () => {
        const {listbox, options} = getDefaultPatterns({
          multi: signal(true),
          softDisabled: signal(true),
          selectionMode: signal('follow'),
        });
        options[2].disabled.set(true);
        listbox.onClick(click(options, 0));
        expect(listbox.inputs.value()).toEqual(['Apple']);

        listbox.onKeydown(shift());
        listbox.onClick(click(options, 2, {shift: true}));
        expect(listbox.inputs.value()).toEqual(['Apple', 'Apricot']);
        expect(listbox.inputs.activeItem()).toEqual(options[2]);
      });

      it('should do nothing on click if the option is disabled', () => {
        const {listbox, options} = getDefaultPatterns({
          multi: signal(true),
          softDisabled: signal(false),
          selectionMode: signal('follow'),
        });
        options[2].disabled.set(true);
        listbox.onClick(click(options, 0));
        expect(listbox.inputs.value()).toEqual(['Apple']);
        listbox.onKeydown(down({control: true}));
        expect(listbox.inputs.value()).toEqual(['Apple']);
        listbox.onClick(click(options, 2));
        expect(listbox.inputs.value()).toEqual(['Apple']);
      });
    });

    it('should only navigate when readonly', () => {
      const {listbox, options} = getDefaultPatterns({
        readonly: signal(true),
        selectionMode: signal('follow'),
      });
      listbox.onClick(click(options, 0));
      expect(listbox.inputs.value()).toEqual([]);
      listbox.onClick(click(options, 1));
      expect(listbox.inputs.value()).toEqual([]);
      listbox.onClick(click(options, 2));
      expect(listbox.inputs.value()).toEqual([]);
    });

    it('should maintain the range selection between pointer and keyboard', () => {
      const {listbox, options} = getDefaultPatterns({
        multi: signal(true),
        selectionMode: signal('follow'),
      });
      listbox.onClick(click(options, 2));
      listbox.onKeydown(down({control: true}));
      listbox.onKeydown(down({control: true}));

      listbox.onKeydown(shift());
      listbox.onKeydown(space({shift: true}));
      expect(listbox.inputs.value()).toEqual(['Banana', 'Blackberry', 'Blueberry']);
      listbox.onClick(click(options, 0, {shift: true}));
      expect(listbox.inputs.value()).toEqual(['Banana', 'Apricot', 'Apple']);
    });

    it('should select a range from the currently focused option', () => {
      const {listbox, options} = getDefaultPatterns({
        multi: signal(true),
        selectionMode: signal('follow'),
      });
      listbox.onClick(click(options, 0));
      expect(listbox.inputs.value()).toEqual(['Apple']);
      listbox.onKeydown(down({control: true}));
      listbox.onKeydown(down({control: true}));
      listbox.onKeydown(shift());
      listbox.onClick(click(options, 4, {shift: true}));
      expect(listbox.inputs.value()).toEqual(['Apple', 'Banana', 'Blackberry', 'Blueberry']);
    });
  });

  describe('#setDefaultState', () => {
    it('should set the active index to the first option', () => {
      const {listbox} = getDefaultPatterns();
      listbox.setDefaultState();
      expect(listbox.inputs.activeItem()).toBe(listbox.inputs.items()[0]);
    });

    it('should set the active index to the first focusable option', () => {
      const {listbox, options} = getDefaultPatterns({
        softDisabled: signal(false),
      });
      options[0].disabled.set(true);
      listbox.setDefaultState();
      expect(listbox.inputs.activeItem()).toBe(listbox.inputs.items()[1]);
    });

    it('should set the active index to the first selected option', () => {
      const {listbox} = getDefaultPatterns({
        value: signal(['Banana']),
        softDisabled: signal(false),
      });
      listbox.setDefaultState();
      expect(listbox.inputs.activeItem()).toBe(listbox.inputs.items()[2]);
    });

    it('should set the active index to the first focusable selected option', () => {
      const {listbox, options} = getDefaultPatterns({
        value: signal(['Banana', 'Blackberry']),
        softDisabled: signal(false),
      });
      options[2].disabled.set(true);
      listbox.setDefaultState();
      expect(listbox.inputs.activeItem()).toBe(listbox.inputs.items()[3]);
    });

    it('should set the active index to the first option if no selected option is focusable', () => {
      const {listbox, options} = getDefaultPatterns({
        value: signal(['Banana']),
        softDisabled: signal(false),
      });
      options[2].disabled.set(true);
      listbox.setDefaultState();
      expect(listbox.inputs.activeItem()).toBe(listbox.inputs.items()[0]);
    });

    describe('#setDefaultStateEffect', () => {
      it('should set default state if not interacted', () => {
        const {listbox, options} = getDefaultPatterns();
        listbox.inputs.value.set(['Banana']); // Banana is options[2]
        listbox.setDefaultStateEffect();
        expect(listbox.inputs.activeItem()).toBe(options[2]); // Should reset to selected Banana
      });

      it('should NOT set default state if keyboard interacted', () => {
        const {listbox, options} = getDefaultPatterns();
        listbox.onKeydown(down()); // Interaction (ArrowDown moves to Apricot, options[1])

        listbox.inputs.value.set(['Banana']); // Banana is options[2]
        listbox.setDefaultStateEffect();
        expect(listbox.inputs.activeItem()).toBe(options[1]); // Should stay on Apricot
      });

      it('should NOT set default state if pointer interacted', () => {
        const {listbox, options} = getDefaultPatterns();
        const clickEvent = {target: options[1].element()} as any as PointerEvent;
        listbox.onClick(clickEvent); // Interaction

        listbox.inputs.value.set(['Banana']); // Banana is options[2]
        listbox.setDefaultStateEffect();
        expect(listbox.inputs.activeItem()).toBe(options[1]); // Should stay on Apricot
      });

      it('should NOT set default state if focus-in interacted', () => {
        const {listbox, options} = getDefaultPatterns();
        listbox.onFocusIn(); // Interaction

        listbox.inputs.value.set(['Banana']); // Banana is options[2]
        listbox.setDefaultStateEffect();
        expect(listbox.inputs.activeItem()).toBe(options[0]); // Should stay on Apple
      });
    });
  });
});
