import {LiveAnnouncer} from '@angular/cdk/a11y';
import {Direction} from '@angular/cdk/bidi';
import {
  A,
  DOWN_ARROW,
  END,
  ENTER,
  ESCAPE,
  HOME,
  LEFT_ARROW,
  PAGE_DOWN,
  PAGE_UP,
  RIGHT_ARROW,
  SPACE,
  TAB,
  UP_ARROW,
} from '@angular/cdk/keycodes';
import {createCloseScrollStrategy} from '@angular/cdk/overlay';
import {ScrollDispatcher} from '@angular/cdk/scrolling';
import {
  createKeyboardEvent,
  dispatchEvent,
  dispatchFakeEvent,
  dispatchKeyboardEvent,
  provideFakeDirectionality,
  wrappedErrorMessage,
} from '@angular/cdk/testing/private';
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  DebugElement,
  Injector,
  OnInit,
  QueryList,
  Type,
  ViewChild,
  ViewChildren,
  WritableSignal,
  inject,
  signal,
} from '@angular/core';
import {ComponentFixture, TestBed} from '@angular/core/testing';
import {
  ControlValueAccessor,
  FormBuilder,
  FormControl,
  FormGroup,
  FormGroupDirective,
  FormsModule,
  NG_VALUE_ACCESSOR,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import {By} from '@angular/platform-browser';
import {Subject, Subscription} from 'rxjs';
import {map} from 'rxjs/operators';
import {
  ErrorStateMatcher,
  MATERIAL_ANIMATIONS,
  MatOptgroup,
  MatOption,
  MatOptionSelectionChange,
  ThemePalette,
} from '../core';
import {FloatLabelType, MAT_FORM_FIELD_DEFAULT_OPTIONS, MatFormFieldModule} from '../form-field';
import {MAT_SELECT_CONFIG, MatSelectConfig} from '../select';
import {MAT_SELECT_SCROLL_STRATEGY, MatSelect, MatSelectTrigger} from './select';
import {
  getMatSelectDynamicMultipleError,
  getMatSelectNonArrayValueError,
  getMatSelectNonFunctionValueError,
} from './select-errors';

/** Default debounce interval when typing letters to select an option. */
const DEFAULT_TYPEAHEAD_DEBOUNCE_INTERVAL = 200;

describe('MatSelect', () => {
  let dir: WritableSignal<Direction>;
  let scrolledSubject = new Subject();

  beforeEach(() => {
    dir = signal('ltr');
    TestBed.configureTestingModule({
      providers: [
        {provide: MATERIAL_ANIMATIONS, useValue: {animationsDisabled: true}},
        provideFakeDirectionality(dir),
        {
          provide: ScrollDispatcher,
          useFactory: () => ({
            scrolled: () => scrolledSubject,
          }),
        },
      ],
    });
  });

  function getOverlayHost(fixture: ComponentFixture<unknown>): HTMLElement | null {
    return fixture.nativeElement.querySelector('.cdk-overlay-popover');
  }

  function getBackdrop(fixture: ComponentFixture<unknown>): HTMLElement | null {
    return fixture.nativeElement.querySelector('.cdk-overlay-backdrop');
  }

  function wait(milliseconds: number) {
    return new Promise(resolve => setTimeout(resolve, milliseconds));
  }

  describe('core', () => {
    describe('accessibility', () => {
      describe('for select', () => {
        let select: HTMLElement;

        it('should set the role of the select to combobox', () => {
          createComponent(BasicSelect);

          expect(select.getAttribute('role')).toEqual('combobox');
          expect(select.getAttribute('aria-haspopup')).toBe('listbox');
        });

        it('should point the aria-controls attribute to the listbox', () => {
          const fixture = createComponent(BasicSelect);

          expect(select.hasAttribute('aria-controls')).toBe(false);

          fixture.componentInstance.select.open();
          fixture.detectChanges();

          const ariaControls = select.getAttribute('aria-controls');
          expect(ariaControls).toBeTruthy();
          expect(ariaControls).toBe(document.querySelector('.mat-mdc-select-panel')!.id);
        });

        it('should set aria-expanded based on the select open state', () => {
          const fixture = createComponent(BasicSelect);

          expect(select.getAttribute('aria-expanded')).toBe('false');

          fixture.componentInstance.select.open();
          fixture.detectChanges();

          expect(select.getAttribute('aria-expanded')).toBe('true');
        });

        it('should support setting a custom aria-label', () => {
          const fixture = createComponent(BasicSelect);

          fixture.componentInstance.ariaLabel = 'Custom Label';
          fixture.changeDetectorRef.markForCheck();
          fixture.detectChanges();

          expect(select.getAttribute('aria-label')).toEqual('Custom Label');
          expect(select.hasAttribute('aria-labelledby')).toBeFalsy();
        });

        it('should be able to add an extra aria-labelledby on top of the default', () => {
          const fixture = createComponent(BasicSelect);

          fixture.componentInstance.ariaLabelledby = 'myLabelId';
          fixture.changeDetectorRef.markForCheck();
          fixture.detectChanges();

          const labelId = fixture.nativeElement.querySelector('label').id;

          expect(select.getAttribute('aria-labelledby')).toBe(`${labelId} myLabelId`);
        });

        it('should set aria-labelledby to the label ID', () => {
          const fixture = createComponent(BasicSelect);

          fixture.detectChanges();

          const labelId = fixture.nativeElement.querySelector('label').id;
          expect(select.getAttribute('aria-labelledby')).toBe(labelId);
        });

        it('should set the tabindex of the select to 0 by default', () => {
          createComponent(BasicSelect);

          expect(select.getAttribute('tabindex')).toEqual('0');
        });

        it('should set `aria-describedby` to the id of the mat-hint', () => {
          const fixture = createComponent(BasicSelect);

          expect(select.getAttribute('aria-describedby')).toBeNull();

          fixture.componentInstance.hint = 'test';
          fixture.changeDetectorRef.markForCheck();
          fixture.detectChanges();
          const hint = fixture.debugElement.query(By.css('mat-hint')).nativeElement;
          expect(select.getAttribute('aria-describedby')).toBe(hint.getAttribute('id'));
          expect(select.getAttribute('aria-describedby')).toMatch(/^mat-mdc-hint-\w+\d+$/);
        });

        it('should support user binding to `aria-describedby`', () => {
          const fixture = createComponent(BasicSelect);

          fixture.componentInstance.ariaDescribedBy = 'test';
          fixture.changeDetectorRef.markForCheck();
          fixture.detectChanges();
          expect(select.getAttribute('aria-describedby')).toBe('test');
        });

        it('should preserve aria-describedby set directly in the DOM', () => {
          const fixture = createComponent(BasicSelect);

          select.setAttribute('aria-describedby', 'custom');
          fixture.componentInstance.hint = 'test';
          fixture.changeDetectorRef.markForCheck();
          fixture.detectChanges();
          const hint = fixture.debugElement.query(By.css('mat-hint')).nativeElement;

          expect(select.getAttribute('aria-describedby')).toBe(`${hint.getAttribute('id')} custom`);
        });

        it('should be able to override the tabindex', () => {
          const fixture = createComponent(BasicSelect);

          fixture.componentInstance.tabIndexOverride = 3;
          fixture.changeDetectorRef.markForCheck();
          fixture.detectChanges();

          expect(select.getAttribute('tabindex')).toBe('3');
        });

        it('should set aria-required for required selects', () => {
          const fixture = createComponent(BasicSelect);

          expect(select.getAttribute('aria-required'))
            .withContext(`Expected aria-required attr to be false for normal selects.`)
            .toEqual('false');

          fixture.componentInstance.isRequired = true;
          fixture.changeDetectorRef.markForCheck();
          fixture.detectChanges();

          expect(select.getAttribute('aria-required'))
            .withContext(`Expected aria-required attr to be true for required selects.`)
            .toEqual('true');
        });

        it('should set the mat-select-required class for required selects', () => {
          const fixture = createComponent(BasicSelect);

          expect(select.classList).not.toContain(
            'mat-mdc-select-required',
            `Expected the mat-mdc-select-required class not to be set.`,
          );

          fixture.componentInstance.isRequired = true;
          fixture.changeDetectorRef.markForCheck();
          fixture.detectChanges();

          expect(select.classList)
            .withContext(`Expected the mat-mdc-select-required class to be set.`)
            .toContain('mat-mdc-select-required');
        });

        it('should set aria-invalid for selects that are invalid and touched', () => {
          const fixture = createComponent(BasicSelect);

          expect(select.getAttribute('aria-invalid'))
            .withContext(`Expected aria-invalid attr to be false for valid selects.`)
            .toEqual('false');

          fixture.componentInstance.isRequired = true;
          fixture.changeDetectorRef.markForCheck();
          fixture.detectChanges();
          fixture.componentInstance.control.markAsTouched();
          fixture.detectChanges();

          expect(select.getAttribute('aria-invalid'))
            .withContext(`Expected aria-invalid attr to be true for invalid selects.`)
            .toEqual('true');
        });

        it('should set aria-disabled for disabled selects', () => {
          const fixture = createComponent(BasicSelect);

          expect(select.getAttribute('aria-disabled')).toEqual('false');

          fixture.componentInstance.control.disable();
          fixture.detectChanges();

          expect(select.getAttribute('aria-disabled')).toEqual('true');
        });

        it('should set the tabindex of the select to -1 if disabled', () => {
          const fixture = createComponent(BasicSelect);

          fixture.componentInstance.control.disable();
          fixture.detectChanges();
          expect(select.getAttribute('tabindex')).toEqual('-1');

          fixture.componentInstance.control.enable();
          fixture.detectChanges();
          expect(select.getAttribute('tabindex')).toEqual('0');
        });

        it('should select options via the UP/DOWN arrow keys on a closed select', () => {
          const fixture = createComponent(BasicSelect);
          const formControl = fixture.componentInstance.control;
          const options = fixture.componentInstance.options.toArray();

          expect(formControl.value).withContext('Expected no initial value.').toBeFalsy();

          dispatchKeyboardEvent(select, 'keydown', DOWN_ARROW);

          expect(options[0].selected)
            .withContext('Expected first option to be selected.')
            .toBe(true);
          expect(formControl.value)
            .withContext('Expected value from first option to have been set on the model.')
            .toBe(options[0].value);

          dispatchKeyboardEvent(select, 'keydown', DOWN_ARROW);
          dispatchKeyboardEvent(select, 'keydown', DOWN_ARROW);

          // Note that the third option is skipped, because it is disabled.
          // Note that the third option is skipped, because it is disabled.
          expect(options[3].selected)
            .withContext('Expected fourth option to be selected.')
            .toBe(true);
          expect(formControl.value)
            .withContext('Expected value from fourth option to have been set on the model.')
            .toBe(options[3].value);

          dispatchKeyboardEvent(select, 'keydown', UP_ARROW);

          expect(options[1].selected)
            .withContext('Expected second option to be selected.')
            .toBe(true);
          expect(formControl.value)
            .withContext('Expected value from second option to have been set on the model.')
            .toBe(options[1].value);
        });

        it('should go back to first option if value is reset after interacting using the arrow keys on a closed select', () => {
          const fixture = createComponent(BasicSelect);
          const formControl = fixture.componentInstance.control;
          const options = fixture.componentInstance.options.toArray();

          expect(formControl.value).withContext('Expected no initial value.').toBeFalsy();

          dispatchKeyboardEvent(select, 'keydown', DOWN_ARROW);

          expect(options[0].selected)
            .withContext('Expected first option to be selected.')
            .toBe(true);
          expect(formControl.value)
            .withContext('Expected value from first option to have been set on the model.')
            .toBe(options[0].value);

          formControl.reset();
          fixture.detectChanges();

          expect(options[0].selected)
            .withContext('Expected first option to be deselected.')
            .toBe(false);
          expect(formControl.value).withContext('Expected value to be reset.').toBeFalsy();

          dispatchKeyboardEvent(select, 'keydown', DOWN_ARROW);

          expect(options[0].selected)
            .withContext('Expected first option to be selected again.')
            .toBe(true);
          expect(formControl.value)
            .withContext('Expected value from first option to have been set on the model again.')
            .toBe(options[0].value);
        });

        it('should select first/last options via the HOME/END keys on a closed select', () => {
          const fixture = createComponent(BasicSelect);
          const formControl = fixture.componentInstance.control;
          const firstOption = fixture.componentInstance.options.first;
          const lastOption = fixture.componentInstance.options.last;

          expect(formControl.value).withContext('Expected no initial value.').toBeFalsy();

          const endEvent = dispatchKeyboardEvent(select, 'keydown', END);

          expect(endEvent.defaultPrevented).toBe(true);
          expect(lastOption.selected)
            .withContext('Expected last option to be selected.')
            .toBe(true);
          expect(formControl.value)
            .withContext('Expected value from last option to have been set on the model.')
            .toBe(lastOption.value);

          const homeEvent = dispatchKeyboardEvent(select, 'keydown', HOME);

          expect(homeEvent.defaultPrevented).toBe(true);
          expect(firstOption.selected)
            .withContext('Expected first option to be selected.')
            .toBe(true);
          expect(formControl.value)
            .withContext('Expected value from first option to have been set on the model.')
            .toBe(firstOption.value);
        });

        it('should select first/last options via the PAGE_DOWN/PAGE_UP keys on a closed select with less than 10 options', () => {
          const fixture = createComponent(BasicSelect);
          const formControl = fixture.componentInstance.control;
          const firstOption = fixture.componentInstance.options.first;
          const lastOption = fixture.componentInstance.options.last;

          expect(formControl.value).withContext('Expected no initial value.').toBeFalsy();
          expect(fixture.componentInstance.select._keyManager.activeItemIndex).toBe(-1);

          const endEvent = dispatchKeyboardEvent(select, 'keydown', PAGE_DOWN);

          expect(fixture.componentInstance.select._keyManager.activeItemIndex).toBe(7);
          expect(endEvent.defaultPrevented).toBe(true);
          expect(lastOption.selected)
            .withContext('Expected last option to be selected.')
            .toBe(true);
          expect(formControl.value)
            .withContext('Expected value from last option to have been set on the model.')
            .toBe(lastOption.value);

          const homeEvent = dispatchKeyboardEvent(select, 'keydown', PAGE_UP);

          expect(fixture.componentInstance.select._keyManager.activeItemIndex).toBe(0);
          expect(homeEvent.defaultPrevented).toBe(true);
          expect(firstOption.selected)
            .withContext('Expected first option to be selected.')
            .toBe(true);
          expect(formControl.value)
            .withContext('Expected value from first option to have been set on the model.')
            .toBe(firstOption.value);
        });

        it('should resume focus from selected item after selecting via click', () => {
          const fixture = createComponent(BasicSelect);
          const formControl = fixture.componentInstance.control;
          const options = fixture.componentInstance.options.toArray();

          expect(formControl.value).withContext('Expected no initial value.').toBeFalsy();

          fixture.componentInstance.select.open();
          fixture.detectChanges();

          (getOverlayHost(fixture)?.querySelectorAll('mat-option')[3] as HTMLElement).click();
          fixture.detectChanges();

          expect(formControl.value).toBe(options[3].value);

          dispatchKeyboardEvent(select, 'keydown', DOWN_ARROW);
          fixture.detectChanges();

          expect(formControl.value).toBe(options[4].value);
        });

        it('should select options via LEFT/RIGHT arrow keys on a closed select', () => {
          const fixture = createComponent(BasicSelect);
          const formControl = fixture.componentInstance.control;
          const options = fixture.componentInstance.options.toArray();

          expect(formControl.value).withContext('Expected no initial value.').toBeFalsy();

          dispatchKeyboardEvent(select, 'keydown', RIGHT_ARROW);

          expect(options[0].selected)
            .withContext('Expected first option to be selected.')
            .toBe(true);
          expect(formControl.value)
            .withContext('Expected value from first option to have been set on the model.')
            .toBe(options[0].value);

          dispatchKeyboardEvent(select, 'keydown', RIGHT_ARROW);
          dispatchKeyboardEvent(select, 'keydown', RIGHT_ARROW);

          // Note that the third option is skipped, because it is disabled.
          // Note that the third option is skipped, because it is disabled.
          expect(options[3].selected)
            .withContext('Expected fourth option to be selected.')
            .toBe(true);
          expect(formControl.value)
            .withContext('Expected value from fourth option to have been set on the model.')
            .toBe(options[3].value);

          dispatchKeyboardEvent(select, 'keydown', LEFT_ARROW);

          expect(options[1].selected)
            .withContext('Expected second option to be selected.')
            .toBe(true);
          expect(formControl.value)
            .withContext('Expected value from second option to have been set on the model.')
            .toBe(options[1].value);
        });

        it('should announce changes via the keyboard on a closed select', () => {
          createComponent(BasicSelect);
          const liveAnnouncer = TestBed.inject(LiveAnnouncer);
          spyOn(liveAnnouncer, 'announce');

          dispatchKeyboardEvent(select, 'keydown', RIGHT_ARROW);

          expect(liveAnnouncer.announce).toHaveBeenCalledWith('Steak', jasmine.any(Number));
        });

        it('should not throw when reaching a reset option using the arrow keys on a closed select', () => {
          const fixture = createComponent(BasicSelect);

          fixture.componentInstance.foods = [
            {value: 'steak-0', viewValue: 'Steak'},
            {value: null, viewValue: 'None'},
          ];
          fixture.changeDetectorRef.markForCheck();
          fixture.detectChanges();
          fixture.componentInstance.control.setValue('steak-0');

          expect(() => {
            dispatchKeyboardEvent(select, 'keydown', DOWN_ARROW);
            fixture.detectChanges();
          }).not.toThrow();
        });

        it('should open a single-selection select using ALT + DOWN_ARROW', () => {
          const fixture = createComponent(BasicSelect);
          const {control: formControl, select: selectInstance} = fixture.componentInstance;

          expect(selectInstance.panelOpen).withContext('Expected select to be closed.').toBe(false);
          expect(formControl.value).withContext('Expected no initial value.').toBeFalsy();

          const event = createKeyboardEvent('keydown', DOWN_ARROW, undefined, {alt: true});

          dispatchEvent(select, event);

          expect(selectInstance.panelOpen).withContext('Expected select to be open.').toBe(true);
          expect(formControl.value).withContext('Expected value not to have changed.').toBeFalsy();
        });

        it('should open a single-selection select using ALT + UP_ARROW', () => {
          const fixture = createComponent(BasicSelect);
          const {control: formControl, select: selectInstance} = fixture.componentInstance;

          expect(selectInstance.panelOpen).withContext('Expected select to be closed.').toBe(false);
          expect(formControl.value).withContext('Expected no initial value.').toBeFalsy();

          const event = createKeyboardEvent('keydown', UP_ARROW, undefined, {alt: true});

          dispatchEvent(select, event);

          expect(selectInstance.panelOpen).withContext('Expected select to be open.').toBe(true);
          expect(formControl.value).withContext('Expected value not to have changed.').toBeFalsy();
        });

        it('should close when pressing ALT + DOWN_ARROW', () => {
          const fixture = createComponent(BasicSelect);
          const {select: selectInstance} = fixture.componentInstance;

          selectInstance.open();
          fixture.detectChanges();

          expect(selectInstance.panelOpen).withContext('Expected select to be open.').toBe(true);

          const event = createKeyboardEvent('keydown', DOWN_ARROW, undefined, {alt: true});

          dispatchEvent(select, event);

          expect(selectInstance.panelOpen).withContext('Expected select to be closed.').toBe(false);
          expect(event.defaultPrevented)
            .withContext('Expected default action to be prevented.')
            .toBe(true);
        });

        it('should close when pressing ALT + UP_ARROW', () => {
          const fixture = createComponent(BasicSelect);
          const {select: selectInstance} = fixture.componentInstance;

          selectInstance.open();
          fixture.detectChanges();

          expect(selectInstance.panelOpen).withContext('Expected select to be open.').toBe(true);

          const event = createKeyboardEvent('keydown', UP_ARROW, undefined, {alt: true});

          dispatchEvent(select, event);

          expect(selectInstance.panelOpen).withContext('Expected select to be closed.').toBe(false);
          expect(event.defaultPrevented)
            .withContext('Expected default action to be prevented.')
            .toBe(true);
        });

        it('should be able to select options by typing on a closed select', async () => {
          const fixture = createComponent(BasicSelect);
          const formControl = fixture.componentInstance.control;
          const options = fixture.componentInstance.options.toArray();

          expect(formControl.value).withContext('Expected no initial value.').toBeFalsy();

          dispatchEvent(select, createKeyboardEvent('keydown', 80, 'p'));
          await wait(DEFAULT_TYPEAHEAD_DEBOUNCE_INTERVAL);

          expect(options[1].selected)
            .withContext('Expected second option to be selected.')
            .toBe(true);
          expect(formControl.value)
            .withContext('Expected value from second option to have been set on the model.')
            .toBe(options[1].value);

          dispatchEvent(select, createKeyboardEvent('keydown', 69, 'e'));
          await wait(DEFAULT_TYPEAHEAD_DEBOUNCE_INTERVAL);

          expect(options[5].selected)
            .withContext('Expected sixth option to be selected.')
            .toBe(true);
          expect(formControl.value)
            .withContext('Expected value from sixth option to have been set on the model.')
            .toBe(options[5].value);
        });

        it('should not open the select when pressing space while typing', async () => {
          const fixture = createComponent(BasicSelect);
          const selectInstance = fixture.componentInstance.select;

          fixture.componentInstance.typeaheadDebounceInterval = DEFAULT_TYPEAHEAD_DEBOUNCE_INTERVAL;
          fixture.changeDetectorRef.markForCheck();
          fixture.detectChanges();

          expect(selectInstance.panelOpen)
            .withContext('Expected select to be closed on init.')
            .toBe(false);

          dispatchEvent(select, createKeyboardEvent('keydown', 80, 'p'));
          await wait(DEFAULT_TYPEAHEAD_DEBOUNCE_INTERVAL / 2);
          fixture.detectChanges();

          dispatchKeyboardEvent(select, 'keydown', SPACE);
          fixture.detectChanges();

          expect(selectInstance.panelOpen)
            .withContext('Expected select to remain closed after space was pressed.')
            .toBe(false);

          await wait(DEFAULT_TYPEAHEAD_DEBOUNCE_INTERVAL / 2);
          fixture.detectChanges();

          expect(selectInstance.panelOpen)
            .withContext('Expected select to be closed when the timer runs out.')
            .toBe(false);
        });

        it('should be able to customize the typeahead debounce interval', async () => {
          const fixture = createComponent(BasicSelect);
          const formControl = fixture.componentInstance.control;
          const options = fixture.componentInstance.options.toArray();

          fixture.componentInstance.typeaheadDebounceInterval = 1337;
          fixture.changeDetectorRef.markForCheck();
          fixture.detectChanges();

          expect(formControl.value).withContext('Expected no initial value.').toBeFalsy();

          dispatchEvent(select, createKeyboardEvent('keydown', 80, 'p'));
          await wait(DEFAULT_TYPEAHEAD_DEBOUNCE_INTERVAL);

          expect(formControl.value)
            .withContext('Expected no value after a bit of time has passed.')
            .toBeFalsy();

          await wait(1337);

          expect(options[1].selected)
            .withContext('Expected second option to be selected after all the time has passed.')
            .toBe(true);
          expect(formControl.value)
            .withContext('Expected value from second option to have been set on the model.')
            .toBe(options[1].value);
        });

        it('should cancel the typeahead selection on blur', async () => {
          const fixture = createComponent(BasicSelect);
          const formControl = fixture.componentInstance.control;
          const options = fixture.componentInstance.options.toArray();

          expect(formControl.value).withContext('Expected no initial value.').toBeFalsy();

          dispatchEvent(select, createKeyboardEvent('keydown', 80, 'p'));
          dispatchFakeEvent(select, 'blur');
          await wait(DEFAULT_TYPEAHEAD_DEBOUNCE_INTERVAL);

          expect(options.some(o => o.selected))
            .withContext('Expected no options to be selected.')
            .toBe(false);
          expect(formControl.value).withContext('Expected no value to be assigned.').toBeFalsy();
        });

        it('should open the panel when pressing a vertical arrow key on a closed multiple select', () => {
          const multiFixture = createComponent(MultiSelect);
          const instance = multiFixture.componentInstance;

          const initialValue = instance.control.value;

          expect(instance.select.panelOpen).withContext('Expected panel to be closed.').toBe(false);

          const event = dispatchKeyboardEvent(select, 'keydown', DOWN_ARROW);

          expect(instance.select.panelOpen).withContext('Expected panel to be open.').toBe(true);
          expect(instance.control.value)
            .withContext('Expected value to stay the same.')
            .toBe(initialValue);
          expect(event.defaultPrevented)
            .withContext('Expected default to be prevented.')
            .toBe(true);
        });

        it('should open the panel when pressing a horizontal arrow key on closed multiple select', () => {
          const multiFixture = createComponent(MultiSelect);
          const instance = multiFixture.componentInstance;

          const initialValue = instance.control.value;

          expect(instance.select.panelOpen).withContext('Expected panel to be closed.').toBe(false);

          const event = dispatchKeyboardEvent(select, 'keydown', RIGHT_ARROW);

          expect(instance.select.panelOpen).withContext('Expected panel to be open.').toBe(true);
          expect(instance.control.value)
            .withContext('Expected value to stay the same.')
            .toBe(initialValue);
          expect(event.defaultPrevented)
            .withContext('Expected default to be prevented.')
            .toBe(true);
        });

        it('should do nothing when typing on a closed multi-select', () => {
          const multiFixture = createComponent(MultiSelect);
          const instance = multiFixture.componentInstance;

          const initialValue = instance.control.value;

          expect(instance.select.panelOpen).withContext('Expected panel to be closed.').toBe(false);

          dispatchEvent(select, createKeyboardEvent('keydown', 80, 'p'));

          expect(instance.select.panelOpen)
            .withContext('Expected panel to stay closed.')
            .toBe(false);
          expect(instance.control.value)
            .withContext('Expected value to stay the same.')
            .toBe(initialValue);
        });

        it('should do nothing if the key manager did not change the active item', () => {
          const fixture = createComponent(BasicSelect);
          const formControl = fixture.componentInstance.control;

          expect(formControl.value)
            .withContext('Expected form control value to be empty.')
            .toBeNull();
          expect(formControl.pristine).withContext('Expected form control to be clean.').toBe(true);

          dispatchKeyboardEvent(select, 'keydown', 16); // Press a random key.

          expect(formControl.value)
            .withContext('Expected form control value to stay empty.')
            .toBeNull();
          expect(formControl.pristine)
            .withContext('Expected form control to stay clean.')
            .toBe(true);
        });

        it('should continue from the selected option when the value is set programmatically', () => {
          const fixture = createComponent(BasicSelect);
          const formControl = fixture.componentInstance.control;

          formControl.setValue('eggs-5');
          fixture.detectChanges();

          dispatchKeyboardEvent(select, 'keydown', DOWN_ARROW);

          expect(formControl.value).toBe('pasta-6');
          expect(fixture.componentInstance.options.toArray()[6].selected).toBe(true);
        });

        it('should not shift focus when the selected options are updated programmatically in a multi select', () => {
          const multiFixture = createComponent(MultiSelect);

          multiFixture.componentInstance.select.open();
          multiFixture.detectChanges();

          const options = getOverlayHost(multiFixture)!.querySelectorAll(
            'mat-option',
          ) as NodeListOf<HTMLElement>;

          select.focus();
          multiFixture.detectChanges();
          multiFixture.componentInstance.select._keyManager.setActiveItem(3);
          multiFixture.detectChanges();

          expect(document.activeElement)
            .withContext('Expected select to have DOM focus.')
            .toBe(select);
          expect(select.getAttribute('aria-activedescendant'))
            .withContext('Expected fourth option to be activated.')
            .toBe(options[3].id);

          multiFixture.componentInstance.control.setValue(['steak-0', 'sushi-7']);
          multiFixture.detectChanges();

          expect(document.activeElement)
            .withContext('Expected select to have DOM focus.')
            .toBe(select);
          expect(select.getAttribute('aria-activedescendant'))
            .withContext('Expected fourth optino to remain activated.')
            .toBe(options[3].id);
        });

        it('should not cycle through the options if the control is disabled', () => {
          const fixture = createComponent(BasicSelect);
          const formControl = fixture.componentInstance.control;

          formControl.setValue('eggs-5');
          formControl.disable();

          dispatchKeyboardEvent(select, 'keydown', DOWN_ARROW);

          expect(formControl.value)
            .withContext('Expected value to remain unchaged.')
            .toBe('eggs-5');
        });

        it('should not wrap selection after reaching the end of the options', () => {
          const fixture = createComponent(BasicSelect);
          const lastOption = fixture.componentInstance.options.last;

          fixture.componentInstance.options.forEach(() => {
            dispatchKeyboardEvent(select, 'keydown', DOWN_ARROW);
          });

          expect(lastOption.selected)
            .withContext('Expected last option to be selected.')
            .toBe(true);

          dispatchKeyboardEvent(select, 'keydown', DOWN_ARROW);

          expect(lastOption.selected)
            .withContext('Expected last option to stay selected.')
            .toBe(true);
        });

        it('should not open a multiple select when tabbing through', () => {
          const multiFixture = createComponent(MultiSelect);

          expect(multiFixture.componentInstance.select.panelOpen)
            .withContext('Expected panel to be closed initially.')
            .toBe(false);

          dispatchKeyboardEvent(select, 'keydown', TAB);

          expect(multiFixture.componentInstance.select.panelOpen)
            .withContext('Expected panel to stay closed.')
            .toBe(false);
        });

        it('should toggle the next option when pressing shift + DOWN_ARROW on a multi-select', () => {
          const multiFixture = createComponent(MultiSelect);
          const event = createKeyboardEvent('keydown', DOWN_ARROW, undefined, {shift: true});

          multiFixture.componentInstance.select.open();
          multiFixture.detectChanges();

          expect(multiFixture.componentInstance.select.value).toBeFalsy();

          dispatchEvent(select, event);
          multiFixture.detectChanges();

          expect(multiFixture.componentInstance.select.value).toEqual(['pizza-1']);

          dispatchEvent(select, event);
          multiFixture.detectChanges();

          expect(multiFixture.componentInstance.select.value).toEqual(['pizza-1', 'tacos-2']);
        });

        it('should toggle the previous option when pressing shift + UP_ARROW on a multi-select', () => {
          const multiFixture = createComponent(MultiSelect);
          const event = createKeyboardEvent('keydown', UP_ARROW, undefined, {shift: true});

          multiFixture.componentInstance.select.open();
          multiFixture.detectChanges();

          // Move focus down first.
          for (let i = 0; i < 5; i++) {
            dispatchKeyboardEvent(select, 'keydown', DOWN_ARROW);
            multiFixture.detectChanges();
          }

          expect(multiFixture.componentInstance.select.value).toBeFalsy();

          dispatchEvent(select, event);
          multiFixture.detectChanges();

          expect(multiFixture.componentInstance.select.value).toEqual(['chips-4']);

          dispatchEvent(select, event);
          multiFixture.detectChanges();

          expect(multiFixture.componentInstance.select.value).toEqual(['sandwich-3', 'chips-4']);
        });

        it('should prevent the default action when pressing space', () => {
          createComponent(BasicSelect);
          const event = dispatchKeyboardEvent(select, 'keydown', SPACE);
          expect(event.defaultPrevented).toBe(true);
        });

        it('should prevent the default action when pressing enter', () => {
          createComponent(BasicSelect);
          const event = dispatchKeyboardEvent(select, 'keydown', ENTER);
          expect(event.defaultPrevented).toBe(true);
        });

        it('should not prevent the default actions on selection keys when pressing a modifier', () => {
          createComponent(BasicSelect);

          [ENTER, SPACE].forEach(key => {
            const event = createKeyboardEvent('keydown', key, undefined, {shift: true});
            expect(event.defaultPrevented).toBe(false);
          });
        });

        it('should consider the selection a result of a user action when closed', () => {
          const fixture = createComponent(BasicSelect);
          const option = fixture.componentInstance.options.first;
          const spy = jasmine.createSpy('option selection spy');
          const subscription = option.onSelectionChange
            .pipe(map(e => e.isUserInput))
            .subscribe(spy);

          dispatchKeyboardEvent(select, 'keydown', DOWN_ARROW);
          expect(spy).toHaveBeenCalledWith(true);

          subscription.unsubscribe();
        });

        it('should be able to focus the select trigger', () => {
          const fixture = createComponent(BasicSelect);

          document.body.focus(); // ensure that focus isn't on the trigger already

          fixture.componentInstance.select.focus();

          expect(document.activeElement)
            .withContext('Expected select element to be focused.')
            .toBe(select);
        });

        it('should set `aria-multiselectable` to true on the listbox inside multi select', () => {
          const multiFixture = createComponent(MultiSelect);
          multiFixture.componentInstance.select.open();
          multiFixture.detectChanges();

          const panel = document.querySelector('.mat-mdc-select-panel')!;
          expect(panel.getAttribute('aria-multiselectable')).toBe('true');
        });

        it('should set aria-multiselectable false on single-selection instances', () => {
          const fixture = createComponent(BasicSelect);

          fixture.componentInstance.select.open();
          fixture.detectChanges();

          const panel = document.querySelector('.mat-mdc-select-panel')!;
          expect(panel.getAttribute('aria-multiselectable')).toBe('false');
        });

        it('should set aria-activedescendant only while the panel is open', () => {
          const fixture = createComponent(BasicSelect);

          fixture.componentInstance.control.setValue('chips-4');
          fixture.detectChanges();

          const host = fixture.debugElement.query(By.css('mat-select'))!.nativeElement;

          expect(host.hasAttribute('aria-activedescendant'))
            .withContext('Expected no aria-activedescendant on init.')
            .toBe(false);

          fixture.componentInstance.select.open();
          fixture.detectChanges();

          const options = getOverlayHost(fixture)!.querySelectorAll('mat-option');

          expect(host.getAttribute('aria-activedescendant'))
            .withContext('Expected aria-activedescendant to match the active option.')
            .toBe(options[4].id);

          fixture.componentInstance.select.close();
          fixture.detectChanges();

          expect(host.hasAttribute('aria-activedescendant'))
            .withContext('Expected no aria-activedescendant when closed.')
            .toBe(false);
        });

        it('should expose the initial selection on first open and during navigation', async () => {
          const fixture = createComponent(BasicSelectOnPushPreselected);
          await fixture.whenRenderingDone();

          select.focus();
          dispatchKeyboardEvent(select, 'keydown', SPACE);
          fixture.detectChanges();

          const options = getOverlayHost(fixture)!.querySelectorAll('mat-option');
          expect(select.getAttribute('aria-activedescendant')).toBe(options[1].id);
          expect(options[1].getAttribute('aria-selected')).toBe('true');

          dispatchKeyboardEvent(select, 'keydown', DOWN_ARROW);
          fixture.detectChanges();

          expect(select.getAttribute('aria-activedescendant')).toBe(options[2].id);
          expect(options[2].getAttribute('aria-selected')).toBe('false');
          expect(options[1].getAttribute('aria-selected')).toBe('true');

          dispatchKeyboardEvent(select, 'keydown', UP_ARROW);
          fixture.detectChanges();

          expect(select.getAttribute('aria-activedescendant')).toBe(options[1].id);
          expect(options[1].getAttribute('aria-selected')).toBe('true');
        });

        it('should set aria-activedescendant based on the focused option', () => {
          const fixture = createComponent(BasicSelect);
          const host = fixture.debugElement.query(By.css('mat-select'))!.nativeElement;

          fixture.componentInstance.select.open();
          fixture.detectChanges();

          const options = getOverlayHost(fixture)!.querySelectorAll('mat-option');

          expect(host.getAttribute('aria-activedescendant')).toBe(options[0].id);

          [1, 2, 3].forEach(() => {
            dispatchKeyboardEvent(host, 'keydown', DOWN_ARROW);
            fixture.detectChanges();
          });

          expect(host.getAttribute('aria-activedescendant')).toBe(options[3].id);

          dispatchKeyboardEvent(host, 'keydown', UP_ARROW);
          fixture.detectChanges();

          expect(host.getAttribute('aria-activedescendant')).toBe(options[2].id);
        });

        it('should not change the aria-activedescendant using the horizontal arrow keys', () => {
          const fixture = createComponent(BasicSelect);
          const host = fixture.debugElement.query(By.css('mat-select'))!.nativeElement;

          fixture.componentInstance.select.open();
          fixture.detectChanges();

          const options = getOverlayHost(fixture)!.querySelectorAll('mat-option');

          expect(host.getAttribute('aria-activedescendant')).toBe(options[0].id);

          [1, 2, 3].forEach(() => {
            dispatchKeyboardEvent(host, 'keydown', RIGHT_ARROW);
            fixture.detectChanges();
          });

          expect(host.getAttribute('aria-activedescendant')).toBe(options[0].id);
        });

        it('should restore focus to the trigger after selecting an option in multi-select mode', () => {
          const multiFixture = createComponent(MultiSelect);
          const instance = multiFixture.componentInstance;

          instance.select.open();
          multiFixture.detectChanges();

          // Ensure that the select isn't focused to begin with.
          select.blur();
          expect(document.activeElement).not.toBe(select, 'Expected trigger not to be focused.');

          const option = getOverlayHost(multiFixture)!.querySelector('mat-option')! as HTMLElement;
          option.click();
          multiFixture.detectChanges();

          expect(document.activeElement)
            .withContext('Expected trigger to be focused.')
            .toBe(select);
        });

        it('should set a role of listbox on the select panel', () => {
          const fixture = createComponent(BasicSelect);

          fixture.componentInstance.select.open();
          fixture.detectChanges();

          const panel = document.querySelector('.mat-mdc-select-panel')!;
          expect(panel.getAttribute('role')).toBe('listbox');
        });

        it('should point the aria-labelledby of the panel to the field label', () => {
          const fixture = createComponent(BasicSelect);

          fixture.componentInstance.select.open();
          fixture.detectChanges();

          const labelId = fixture.nativeElement.querySelector('label').id;
          const panel = document.querySelector('.mat-mdc-select-panel')!;
          expect(panel.getAttribute('aria-labelledby')).toBe(labelId);
        });

        it('should add a custom aria-labelledby to the panel', () => {
          const fixture = createComponent(BasicSelect);

          fixture.componentInstance.ariaLabelledby = 'myLabelId';
          fixture.changeDetectorRef.markForCheck();
          fixture.componentInstance.select.open();
          fixture.detectChanges();

          const labelId = fixture.nativeElement.querySelector('label').id;
          const panel = document.querySelector('.mat-mdc-select-panel')!;
          expect(panel.getAttribute('aria-labelledby')).toBe(`${labelId} myLabelId`);
        });

        it('should trim the custom panel aria-labelledby when there is no label', () => {
          const fixture = createComponent(BasicSelect);

          fixture.componentInstance.hasLabel = false;
          fixture.componentInstance.ariaLabelledby = 'myLabelId';
          fixture.changeDetectorRef.markForCheck();
          fixture.componentInstance.select.open();
          fixture.detectChanges();

          // Note that we assert that there are no spaces around the value.
          const panel = document.querySelector('.mat-mdc-select-panel')!;
          expect(panel.getAttribute('aria-labelledby')).toBe(`myLabelId`);
        });

        it('should clear aria-labelledby from the panel if an aria-label is set', () => {
          const fixture = createComponent(BasicSelect);

          fixture.componentInstance.ariaLabel = 'My label';
          fixture.changeDetectorRef.markForCheck();
          fixture.componentInstance.select.open();
          fixture.detectChanges();

          const panel = document.querySelector('.mat-mdc-select-panel')!;
          expect(panel.getAttribute('aria-label')).toBe('My label');
          expect(panel.hasAttribute('aria-labelledby')).toBe(false);
        });

        function createComponent<T>(component: Type<T>): ComponentFixture<T> {
          const fixture = TestBed.createComponent(component);
          fixture.detectChanges();
          select = fixture.debugElement.query(By.css('mat-select'))!.nativeElement;
          return fixture;
        }
      });

      describe('for options', () => {
        let trigger: HTMLElement;
        let options: HTMLElement[];

        it('should set the role of mat-option to option', () => {
          createComponent(BasicSelect);

          expect(options[0].getAttribute('role')).toEqual('option');
          expect(options[1].getAttribute('role')).toEqual('option');
          expect(options[2].getAttribute('role')).toEqual('option');
        });

        it('should set aria-selected on each option for single select', () => {
          const fixture = createComponent(BasicSelect);

          expect(options.every(option => option.getAttribute('aria-selected') === 'false'))
            .withContext(
              'Expected all unselected single-select options to have ' + 'aria-selected="false".',
            )
            .toBe(true);

          options[1].click();
          fixture.detectChanges();

          trigger.click();
          fixture.detectChanges();

          expect(options[1].getAttribute('aria-selected'))
            .withContext(
              'Expected selected single-select option to have ' + 'aria-selected="true".',
            )
            .toEqual('true');
          options.splice(1, 1);
          expect(options.every(option => option.getAttribute('aria-selected') === 'false'))
            .withContext(
              'Expected all unselected single-select options to have ' + 'aria-selected="false".',
            )
            .toBe(true);
        });

        it('should set aria-selected on each option for multi-select', () => {
          const multiFixture = createComponent(MultiSelect);

          expect(
            options.every(
              option =>
                option.hasAttribute('aria-selected') &&
                option.getAttribute('aria-selected') === 'false',
            ),
          )
            .withContext(
              'Expected all unselected multi-select options to have ' + 'aria-selected="false".',
            )
            .toBe(true);

          options[1].click();
          multiFixture.detectChanges();

          trigger.click();
          multiFixture.detectChanges();

          expect(options[1].getAttribute('aria-selected'))
            .withContext('Expected selected multi-select option to have aria-selected="true".')
            .toEqual('true');
          options.splice(1, 1);
          expect(
            options.every(
              option =>
                option.hasAttribute('aria-selected') &&
                option.getAttribute('aria-selected') === 'false',
            ),
          )
            .withContext(
              'Expected all unselected multi-select options to have ' + 'aria-selected="false".',
            )
            .toBe(true);
        });

        it('should omit the tabindex attribute on each option', () => {
          createComponent(BasicSelect);

          expect(options[0].hasAttribute('tabindex')).toBeFalse();
          expect(options[1].hasAttribute('tabindex')).toBeFalse();
          expect(options[2].hasAttribute('tabindex')).toBeFalse();
        });

        it('should set aria-disabled for disabled options', () => {
          const fixture = createComponent(BasicSelect);

          expect(options[0].getAttribute('aria-disabled')).toEqual('false');
          expect(options[1].getAttribute('aria-disabled')).toEqual('false');
          expect(options[2].getAttribute('aria-disabled')).toEqual('true');

          fixture.componentInstance.foods[2]['disabled'] = false;
          fixture.changeDetectorRef.markForCheck();
          fixture.detectChanges();

          expect(options[0].getAttribute('aria-disabled')).toEqual('false');
          expect(options[1].getAttribute('aria-disabled')).toEqual('false');
          expect(options[2].getAttribute('aria-disabled')).toEqual('false');
        });

        it('should remove the active state from options that have been deselected while closed', () => {
          const fixture = createComponent(BasicSelect);
          let activeOptions = options.filter(option => {
            return option.classList.contains('mat-mdc-option-active');
          });
          expect(activeOptions)
            .withContext('Expected first option to have active styles.')
            .toEqual([options[0]]);

          options[1].click();
          fixture.detectChanges();

          fixture.componentInstance.select.open();
          fixture.detectChanges();
          fixture.detectChanges();

          activeOptions = options.filter(option => {
            return option.classList.contains('mat-mdc-option-active');
          });
          expect(activeOptions)
            .withContext(
              'Expected only selected option to be marked as active after it is ' + 'clicked.',
            )
            .toEqual([options[1]]);

          fixture.componentInstance.control.setValue(fixture.componentInstance.foods[7].value);
          fixture.detectChanges();
          fixture.componentInstance.select.close();
          fixture.detectChanges();

          fixture.componentInstance.select.open();
          fixture.detectChanges();

          activeOptions = options.filter(option => {
            return option.classList.contains('mat-mdc-option-active');
          });
          expect(activeOptions)
            .withContext(
              'Expected only selected option to be marked as active after the ' +
                'value has changed.',
            )
            .toEqual([options[7]]);
        });

        it('should render a checkmark on selected option', () => {
          const fixture = createComponent(BasicSelect);

          fixture.componentInstance.control.setValue(fixture.componentInstance.foods[2].value);
          fixture.detectChanges();

          trigger.click();
          fixture.detectChanges();

          const pseudoCheckboxes = options
            .map(option => option.querySelector('.mat-pseudo-checkbox-minimal'))
            .filter((x): x is HTMLElement => !!x);
          const selectedOption = options[2];

          expect(selectedOption.querySelector('.mat-pseudo-checkbox-minimal')).not.toBeNull();
          expect(pseudoCheckboxes.length).toBe(1);
        });

        it('should render checkboxes for multi-select', () => {
          const multiFixture = TestBed.createComponent(MultiSelect);
          multiFixture.detectChanges();

          multiFixture.componentInstance.control.setValue([
            multiFixture.componentInstance.foods[2].value,
          ]);
          multiFixture.detectChanges();

          trigger = multiFixture.debugElement.query(
            By.css('.mat-mdc-select-trigger'),
          )!.nativeElement;

          trigger.click();
          multiFixture.detectChanges();

          options = Array.from<HTMLElement>(
            getOverlayHost(multiFixture)!.querySelectorAll('mat-option'),
          );
          const pseudoCheckboxes = options
            .map(option => option.querySelector('.mat-pseudo-checkbox.mat-pseudo-checkbox-full'))
            .filter((x): x is HTMLElement => !!x);
          const selectedPseudoCheckbox = pseudoCheckboxes[2];

          expect(pseudoCheckboxes.length)
            .withContext('expecting each option to have a pseudo-checkbox with "full" appearance')
            .toEqual(options.length);
          expect(selectedPseudoCheckbox.classList)
            .withContext('expecting selected pseudo-checkbox to be checked')
            .toContain('mat-pseudo-checkbox-checked');
        });

        function createComponent<T>(component: Type<T>): ComponentFixture<T> {
          const fixture = TestBed.createComponent(component);
          fixture.detectChanges();
          trigger = fixture.debugElement.query(By.css('.mat-mdc-select-trigger'))!.nativeElement;
          trigger.click();
          fixture.detectChanges();

          options = Array.from<HTMLElement>(
            getOverlayHost(fixture)!.querySelectorAll('mat-option'),
          );
          return fixture;
        }
      });

      describe('for option groups', () => {
        let fixture: ComponentFixture<SelectWithGroups>;
        let trigger: HTMLElement;
        let groups: NodeListOf<HTMLElement>;

        beforeEach(() => {
          fixture = TestBed.createComponent(SelectWithGroups);
          fixture.detectChanges();
          trigger = fixture.debugElement.query(By.css('.mat-mdc-select-trigger'))!.nativeElement;
          trigger.click();
          fixture.detectChanges();
          groups = getOverlayHost(fixture)!.querySelectorAll(
            'mat-optgroup',
          ) as NodeListOf<HTMLElement>;
        });

        it('should set the appropriate role', () => {
          expect(groups[0].getAttribute('role')).toBe('group');
        });

        it('should set the `aria-labelledby` attribute', () => {
          let group = groups[0];
          let label = group.querySelector('.mat-mdc-optgroup-label') as HTMLElement;

          expect(label.getAttribute('id'))
            .withContext('Expected label to have an id.')
            .toBeTruthy();
          expect(group.getAttribute('aria-labelledby'))
            .withContext('Expected `aria-labelledby` to match the label id.')
            .toBe(label.getAttribute('id'));
        });

        it('should set the `aria-disabled` attribute if the group is disabled', () => {
          expect(groups[1].getAttribute('aria-disabled')).toBe('true');
        });
      });
    });

    describe('overlay panel', () => {
      let formField: HTMLElement;
      let trigger: HTMLElement;

      it('should not throw when attempting to open too early', () => {
        // Create component and then immediately open without running change detection
        const fixture = TestBed.createComponent(BasicSelect);
        expect(() => fixture.componentInstance.select.open()).not.toThrow();
      });

      it('should not throw when closing too quickly after opening', () => {
        // Need to recreate the testing module, because the issue we're
        // testing for only happens when animations are enabled.
        TestBed.resetTestingModule();
        const fixture = TestBed.createComponent(BasicSelect);
        fixture.detectChanges();
        const select = fixture.componentInstance.select;

        expect(() => {
          select.open();
          select.close();
        }).not.toThrow();
        expect(select.panelOpen).toBe(false);
      });

      it('should open the panel when trigger is clicked', () => {
        const fixture = createComponent(BasicSelect);

        trigger.click();
        fixture.detectChanges();

        const overlay = getOverlayHost(fixture)!;
        expect(fixture.componentInstance.select.panelOpen).toBe(true);
        expect(overlay.textContent).toContain('Steak');
        expect(overlay.textContent).toContain('Pizza');
        expect(overlay.textContent).toContain('Tacos');
      });

      it('should close the panel when an item is clicked', () => {
        const fixture = createComponent(BasicSelect);

        trigger.click();
        fixture.detectChanges();

        const option = getOverlayHost(fixture)?.querySelector('mat-option') as HTMLElement;
        option.click();
        fixture.detectChanges();

        expect(getOverlayHost(fixture)!).toBeFalsy();
        expect(fixture.componentInstance.select.panelOpen).toBe(false);
      });

      it('should close the panel when a click occurs outside the panel', () => {
        const fixture = createComponent(BasicSelect);

        trigger.click();
        fixture.detectChanges();

        getBackdrop(fixture)!.click();
        fixture.detectChanges();

        expect(getOverlayHost(fixture)!).toBeFalsy();
        expect(fixture.componentInstance.select.panelOpen).toBe(false);
      });

      it('should set the width of the overlay based on the trigger', () => {
        const fixture = createComponent(BasicSelect);

        formField.style.width = '200px';

        trigger.click();
        fixture.detectChanges();

        const pane = getOverlayHost(fixture)?.querySelector('.cdk-overlay-pane') as HTMLElement;
        expect(pane.style.width).toBe('200px');
      });

      it('should update the width of the panel on resize', async () => {
        const fixture = createComponent(BasicSelect);

        formField.style.width = '300px';

        trigger.click();
        fixture.detectChanges();

        const pane = getOverlayHost(fixture)?.querySelector('.cdk-overlay-pane') as HTMLElement;
        const initialWidth = parseInt(pane.style.width || '0');

        expect(initialWidth).toBeGreaterThan(0);

        formField.style.width = '400px';
        dispatchFakeEvent(window, 'resize');
        fixture.detectChanges();
        await wait(1000);
        fixture.detectChanges();

        expect(parseInt(pane.style.width || '0')).toBeGreaterThan(initialWidth);
      });

      it('should be able to set a custom width on the select panel', () => {
        const fixture = createComponent(BasicSelect);

        fixture.componentInstance.panelWidth = '42px';
        fixture.changeDetectorRef.markForCheck();
        fixture.detectChanges();

        trigger.click();
        fixture.detectChanges();

        const pane = getOverlayHost(fixture)?.querySelector('.cdk-overlay-pane') as HTMLElement;
        expect(pane.style.width).toBe('42px');
      });

      it('should not set a width on the panel if panelWidth is null', () => {
        const fixture = createComponent(BasicSelect);

        fixture.componentInstance.panelWidth = null;
        fixture.changeDetectorRef.markForCheck();
        fixture.detectChanges();

        trigger.click();
        fixture.detectChanges();

        const pane = getOverlayHost(fixture)?.querySelector('.cdk-overlay-pane') as HTMLElement;
        expect(pane.style.width).toBeFalsy();
      });

      it('should not set a width on the panel if panelWidth is an empty string', () => {
        const fixture = createComponent(BasicSelect);

        fixture.componentInstance.panelWidth = '';
        fixture.changeDetectorRef.markForCheck();
        fixture.detectChanges();

        trigger.click();
        fixture.detectChanges();

        const pane = getOverlayHost(fixture)?.querySelector('.cdk-overlay-pane') as HTMLElement;
        expect(pane.style.width).toBeFalsy();
      });

      it('should not attempt to open a select that does not have any options', () => {
        const fixture = createComponent(BasicSelect);

        fixture.componentInstance.foods = [];
        fixture.changeDetectorRef.markForCheck();
        fixture.detectChanges();

        trigger.click();
        fixture.detectChanges();

        expect(fixture.componentInstance.select.panelOpen).toBe(false);
      });

      it('should close the panel when tabbing out', () => {
        const fixture = createComponent(BasicSelect);

        trigger.click();
        fixture.detectChanges();

        expect(fixture.componentInstance.select.panelOpen).toBe(true);

        dispatchKeyboardEvent(trigger, 'keydown', TAB);
        fixture.detectChanges();

        expect(fixture.componentInstance.select.panelOpen).toBe(false);
      });

      it('should restore focus to the host before tabbing away', () => {
        const fixture = createComponent(BasicSelect);
        const select = fixture.nativeElement.querySelector('.mat-mdc-select');

        trigger.click();
        fixture.detectChanges();

        expect(fixture.componentInstance.select.panelOpen).toBe(true);

        // Use a spy since focus can be flaky in unit tests.
        spyOn(select, 'focus').and.callThrough();

        dispatchKeyboardEvent(trigger, 'keydown', TAB);
        fixture.detectChanges();

        expect(select.focus).toHaveBeenCalled();
      });

      it('should close when tabbing out from inside the panel', () => {
        const fixture = createComponent(BasicSelect);

        trigger.click();
        fixture.detectChanges();

        expect(fixture.componentInstance.select.panelOpen).toBe(true);

        const panel = getOverlayHost(fixture)!.querySelector('.mat-mdc-select-panel')!;
        dispatchKeyboardEvent(panel, 'keydown', TAB);
        fixture.detectChanges();

        expect(fixture.componentInstance.select.panelOpen).toBe(false);
      });

      it('should focus the first option when pressing HOME', () => {
        const fixture = createComponent(BasicSelect);

        fixture.componentInstance.control.setValue('pizza-1');
        fixture.detectChanges();

        trigger.click();
        fixture.detectChanges();

        const event = dispatchKeyboardEvent(trigger, 'keydown', HOME);
        fixture.detectChanges();

        expect(fixture.componentInstance.select._keyManager.activeItemIndex).toBe(0);
        expect(event.defaultPrevented).toBe(true);
      });

      it('should focus the last option when pressing END', () => {
        const fixture = createComponent(BasicSelect);

        fixture.componentInstance.control.setValue('pizza-1');
        fixture.detectChanges();

        trigger.click();
        fixture.detectChanges();

        const event = dispatchKeyboardEvent(trigger, 'keydown', END);
        fixture.detectChanges();

        expect(fixture.componentInstance.select._keyManager.activeItemIndex).toBe(7);
        expect(event.defaultPrevented).toBe(true);
      });

      it('should focus the last option when pressing PAGE_DOWN with less than 10 options', () => {
        const fixture = createComponent(BasicSelect);

        fixture.componentInstance.control.setValue('pizza-1');
        fixture.detectChanges();

        trigger.click();
        fixture.detectChanges();

        const event = dispatchKeyboardEvent(trigger, 'keydown', PAGE_DOWN);
        fixture.detectChanges();

        expect(fixture.componentInstance.select._keyManager.activeItemIndex).toBe(7);
        expect(event.defaultPrevented).toBe(true);
      });

      it('should focus the first option when pressing PAGE_UP with index < 10', () => {
        const fixture = createComponent(BasicSelect);

        fixture.componentInstance.control.setValue('pizza-1');
        fixture.detectChanges();

        trigger.click();
        fixture.detectChanges();

        expect(fixture.componentInstance.select._keyManager.activeItemIndex).toBeLessThan(10);
        const event = dispatchKeyboardEvent(trigger, 'keydown', PAGE_UP);
        fixture.detectChanges();

        expect(fixture.componentInstance.select._keyManager.activeItemIndex).toBe(0);
        expect(event.defaultPrevented).toBe(true);
      });

      it('should be able to set extra classes on the panel', () => {
        const fixture = createComponent(BasicSelect);

        trigger.click();
        fixture.detectChanges();

        const panel = getOverlayHost(fixture)!.querySelector(
          '.mat-mdc-select-panel',
        ) as HTMLElement;

        expect(panel.classList).toContain('custom-one');
        expect(panel.classList).toContain('custom-two');
      });

      it('should update disableRipple properly on each option', () => {
        const fixture = createComponent(BasicSelect);
        const options = fixture.componentInstance.options.toArray();

        expect(options.every(option => option.disableRipple === false))
          .withContext('Expected all options to have disableRipple set to false initially.')
          .toBeTruthy();

        fixture.componentInstance.disableRipple = true;
        fixture.changeDetectorRef.markForCheck();
        fixture.detectChanges();

        expect(options.every(option => option.disableRipple === true))
          .withContext('Expected all options to have disableRipple set to true.')
          .toBeTruthy();
      });

      it('should not show ripples if they were disabled', () => {
        const fixture = createComponent(BasicSelect);

        fixture.componentInstance.disableRipple = true;
        fixture.changeDetectorRef.markForCheck();
        fixture.detectChanges();

        trigger.click();
        fixture.detectChanges();

        const option = getOverlayHost(fixture)!.querySelector('mat-option')!;

        dispatchFakeEvent(option, 'mousedown');
        dispatchFakeEvent(option, 'mouseup');

        expect(option.querySelectorAll('.mat-ripple-element').length).toBe(0);
      });

      it('should be able to render options inside groups with an ng-container', () => {
        const groupFixture = createComponent(SelectWithGroupsAndNgContainer);
        trigger.click();
        groupFixture.detectChanges();

        expect(getOverlayHost(groupFixture)!.querySelectorAll('mat-option').length)
          .withContext('Expected at least one option to be rendered.')
          .toBeGreaterThan(0);
      });

      it('should not consider itself as blurred if the trigger loses focus while the panel is still open', () => {
        const fixture = createComponent(BasicSelect);
        const selectElement = fixture.nativeElement.querySelector('.mat-mdc-select');
        const selectInstance = fixture.componentInstance.select;

        dispatchFakeEvent(selectElement, 'focus');
        fixture.detectChanges();

        expect(selectInstance.focused).withContext('Expected select to be focused.').toBe(true);

        selectInstance.open();
        fixture.detectChanges();
        dispatchFakeEvent(selectElement, 'blur');
        fixture.detectChanges();

        expect(selectInstance.focused)
          .withContext('Expected select element to remain focused.')
          .toBe(true);
      });

      it('should close the panel on scroll event when MAT_SELECT_SCROLL_STRATEGY token was defined with CloseScrollStrategy', () => {
        // Need to recreate the testing module, because the issue we're
        // testing for only the MAT_SELECT_SCROLL_STRATEGY is defined with thw
        // is defined with the CloseScrollStrategy

        TestBed.resetTestingModule();
        TestBed.configureTestingModule({
          providers: [
            {
              provide: MAT_SELECT_SCROLL_STRATEGY,
              useFactory: () => () => createCloseScrollStrategy(TestBed.inject(Injector)),
            },
            {
              provide: ScrollDispatcher,
              useFactory: () => ({
                scrolled: () => scrolledSubject,
              }),
            },
          ],
        });

        const fixture = TestBed.createComponent(BasicSelect);
        fixture.detectChanges();

        const select = fixture.componentInstance.select;
        select.open();

        scrolledSubject.next();
        fixture.detectChanges();

        expect(select.panelOpen).toBe(false);
      });

      function createComponent<T>(component: Type<T>): ComponentFixture<T> {
        const fixture = TestBed.createComponent(component);
        fixture.detectChanges();
        formField = fixture.debugElement.query(By.css('.mat-mdc-form-field'))!.nativeElement;
        trigger = formField.querySelector('.mat-mdc-select-trigger') as HTMLElement;
        return fixture;
      }
    });

    describe('selection logic', () => {
      let trigger: HTMLElement;
      let formField: HTMLElement;
      let label: HTMLLabelElement;

      it('should not float label if no option is selected', () => {
        createComponent(BasicSelect);

        expect(label.classList.contains('mat-form-field-should-float'))
          .withContext('Label should not be floating')
          .toBe(false);
      });

      it('should focus the first option if no option is selected', () => {
        const fixture = createComponent(BasicSelect);

        trigger.click();
        fixture.detectChanges();

        expect(fixture.componentInstance.select._keyManager.activeItemIndex).toEqual(0);
      });

      it('should select an option when it is clicked', () => {
        const fixture = createComponent(BasicSelect);

        trigger.click();
        fixture.detectChanges();

        let option = getOverlayHost(fixture)?.querySelector('mat-option') as HTMLElement;
        option.click();
        fixture.detectChanges();

        trigger.click();
        fixture.detectChanges();

        option = getOverlayHost(fixture)?.querySelector('mat-option') as HTMLElement;

        expect(option.classList).toContain('mdc-list-item--selected');
        expect(fixture.componentInstance.options.first.selected).toBe(true);
        expect(fixture.componentInstance.select.selected).toBe(
          fixture.componentInstance.options.first,
        );
      });

      it('should be able to select an option using the MatOption API', () => {
        const fixture = createComponent(BasicSelect);

        trigger.click();
        fixture.detectChanges();

        const optionInstances = fixture.componentInstance.options.toArray();
        const optionNodes: NodeListOf<HTMLElement> =
          getOverlayHost(fixture)!.querySelectorAll('mat-option');

        optionInstances[1].select();
        fixture.detectChanges();

        expect(optionNodes[1].classList).toContain('mdc-list-item--selected');
        expect(optionInstances[1].selected).toBe(true);
        expect(fixture.componentInstance.select.selected).toBe(optionInstances[1]);
      });

      it('should deselect other options when one is selected', () => {
        const fixture = createComponent(BasicSelect);

        trigger.click();
        fixture.detectChanges();

        let options = getOverlayHost(fixture)!.querySelectorAll(
          'mat-option',
        ) as NodeListOf<HTMLElement>;

        options[0].click();
        fixture.detectChanges();

        trigger.click();
        fixture.detectChanges();

        options = getOverlayHost(fixture)!.querySelectorAll(
          'mat-option',
        ) as NodeListOf<HTMLElement>;
        expect(options[1].classList).not.toContain('mdc-list-item--selected');
        expect(options[2].classList).not.toContain('mdc-list-item--selected');

        const optionInstances = fixture.componentInstance.options.toArray();
        expect(optionInstances[1].selected).toBe(false);
        expect(optionInstances[2].selected).toBe(false);
      });

      it('should deselect other options when one is programmatically selected', () => {
        const fixture = createComponent(BasicSelect);
        let control = fixture.componentInstance.control;
        let foods = fixture.componentInstance.foods;

        trigger.click();
        fixture.detectChanges();

        let options = getOverlayHost(fixture)!.querySelectorAll(
          'mat-option',
        ) as NodeListOf<HTMLElement>;

        options[0].click();
        fixture.detectChanges();

        control.setValue(foods[1].value);
        fixture.detectChanges();

        trigger.click();
        fixture.detectChanges();

        options = getOverlayHost(fixture)!.querySelectorAll(
          'mat-option',
        ) as NodeListOf<HTMLElement>;

        expect(options[0].classList).not.toContain(
          'mdc-list-item--selected',
          'Expected first option to no longer be selected',
        );
        expect(options[1].classList)
          .withContext('Expected second option to be selected')
          .toContain('mdc-list-item--selected');

        const optionInstances = fixture.componentInstance.options.toArray();

        expect(optionInstances[0].selected)
          .withContext('Expected first option to no longer be selected')
          .toBe(false);
        expect(optionInstances[1].selected)
          .withContext('Expected second option to be selected')
          .toBe(true);
      });

      it('should remove selection if option has been removed', async () => {
        const fixture = createComponent(BasicSelect);
        let select = fixture.componentInstance.select;

        trigger.click();
        fixture.detectChanges();
        await fixture.whenRenderingDone();

        let firstOption = getOverlayHost(fixture)!.querySelectorAll('mat-option')[0] as HTMLElement;

        firstOption.click();
        fixture.detectChanges();

        expect(select.selected)
          .withContext('Expected first option to be selected.')
          .toBe(select.options.first);

        fixture.componentInstance.foods = [];
        fixture.changeDetectorRef.markForCheck();
        fixture.detectChanges();
        await fixture.whenRenderingDone();

        expect(select.selected)
          .withContext('Expected selection to be removed when option no longer exists.')
          .toBeUndefined();
      });

      it('should display the selected option in the trigger', () => {
        const fixture = createComponent(BasicSelect);

        trigger.click();
        fixture.detectChanges();

        const option = getOverlayHost(fixture)?.querySelector('mat-option') as HTMLElement;
        option.click();
        fixture.detectChanges();

        const value = fixture.debugElement.query(By.css('.mat-mdc-select-value'))!.nativeElement;

        expect(label.classList.contains('mdc-floating-label--float-above'))
          .withContext('Label should be floating')
          .toBe(true);
        expect(value.textContent).toContain('Steak');
      });

      it('should focus the selected option if an option is selected', () => {
        const fixture = createComponent(BasicSelect);

        // must wait for initial writeValue promise to finish

        fixture.componentInstance.control.setValue('pizza-1');
        fixture.detectChanges();

        trigger.click();
        fixture.detectChanges();

        // must wait for animation to finish
        fixture.detectChanges();
        expect(fixture.componentInstance.select._keyManager.activeItemIndex).toEqual(1);
      });

      it('should select an option that was added after initialization', () => {
        const fixture = createComponent(BasicSelect);

        fixture.componentInstance.foods.push({viewValue: 'Potatoes', value: 'potatoes-8'});
        trigger.click();
        fixture.detectChanges();

        const options = getOverlayHost(fixture)!.querySelectorAll(
          'mat-option',
        ) as NodeListOf<HTMLElement>;
        options[8].click();
        fixture.detectChanges();

        expect(trigger.textContent).toContain('Potatoes');
        expect(fixture.componentInstance.select.selected).toBe(
          fixture.componentInstance.options.last,
        );
      });

      it('should update the trigger when the selected option label is changed', () => {
        const fixture = createComponent(BasicSelect);

        fixture.componentInstance.control.setValue('pizza-1');
        fixture.detectChanges();

        expect(trigger.textContent!.trim()).toBe('Pizza');

        fixture.componentInstance.foods[1].viewValue = 'Calzone';
        fixture.changeDetectorRef.markForCheck();
        fixture.detectChanges();

        expect(trigger.textContent!.trim()).toBe('Calzone');
      });

      it('should update the trigger value if the text as a result of an expression change', () => {
        const fixture = createComponent(BasicSelect);

        fixture.componentInstance.control.setValue('pizza-1');
        fixture.detectChanges();

        expect(trigger.textContent!.trim()).toBe('Pizza');

        fixture.componentInstance.capitalize = true;
        fixture.changeDetectorRef.markForCheck();
        fixture.detectChanges();
        fixture.checkNoChanges();

        expect(trigger.textContent!.trim()).toBe('PIZZA');
      });

      it('should not select disabled options', () => {
        const fixture = createComponent(BasicSelect);

        trigger.click();
        fixture.detectChanges();

        const options = getOverlayHost(fixture)!.querySelectorAll(
          'mat-option',
        ) as NodeListOf<HTMLElement>;
        options[2].click();
        fixture.detectChanges();

        expect(fixture.componentInstance.select.panelOpen).toBe(true);
        expect(options[2].classList).not.toContain('mdc-list-item--selected');
        expect(fixture.componentInstance.select.selected).toBeUndefined();
      });

      it('should not select options inside a disabled group', () => {
        const groupFixture = createComponent(SelectWithGroups);
        trigger.click();
        groupFixture.detectChanges();

        const disabledGroup = getOverlayHost(groupFixture)!.querySelectorAll('mat-optgroup')[1];
        const options = disabledGroup.querySelectorAll('mat-option');

        (options[0] as HTMLElement).click();
        groupFixture.detectChanges();

        expect(groupFixture.componentInstance.select.panelOpen).toBe(true);
        expect(options[0].classList).not.toContain('mdc-list-item--selected');
        expect(groupFixture.componentInstance.select.selected).toBeUndefined();
      });

      it('should not throw if triggerValue accessed with no selected value', () => {
        const fixture = createComponent(BasicSelect);

        expect(() => fixture.componentInstance.select.triggerValue).not.toThrow();
      });

      it('should emit to `optionSelectionChanges` when an option is selected', () => {
        const fixture = createComponent(BasicSelect);

        trigger.click();
        fixture.detectChanges();

        const spy = jasmine.createSpy('option selection spy');
        const subscription = fixture.componentInstance.select.optionSelectionChanges.subscribe(spy);
        const option = getOverlayHost(fixture)?.querySelector('mat-option') as HTMLElement;
        option.click();
        fixture.detectChanges();

        expect(spy).toHaveBeenCalledWith(jasmine.any(MatOptionSelectionChange));

        subscription.unsubscribe();
      });

      it('should handle accessing `optionSelectionChanges` before the options are initialized', () => {
        const fixture = TestBed.createComponent(BasicSelect);

        let spy = jasmine.createSpy('option selection spy');
        let subscription: Subscription;

        expect(fixture.componentInstance.select.options).toBeFalsy();
        expect(() => {
          subscription = fixture.componentInstance.select.optionSelectionChanges.subscribe(spy);
        }).not.toThrow();

        fixture.detectChanges();
        trigger = fixture.debugElement.query(By.css('.mat-mdc-select-trigger'))!.nativeElement;

        trigger.click();
        fixture.detectChanges();

        const option = getOverlayHost(fixture)?.querySelector('mat-option') as HTMLElement;
        option.click();
        fixture.detectChanges();

        expect(spy).toHaveBeenCalledWith(jasmine.any(MatOptionSelectionChange));

        subscription!.unsubscribe();
      });

      it('should emit to `optionSelectionChanges` after the list of options has changed', async () => {
        const fixture = createComponent(BasicSelect);
        let spy = jasmine.createSpy('option selection spy');
        let subscription = fixture.componentInstance.select.optionSelectionChanges.subscribe(spy);
        let selectFirstOption = async () => {
          trigger.click();
          fixture.detectChanges();
          await fixture.whenRenderingDone();

          const option = getOverlayHost(fixture)?.querySelector('mat-option') as HTMLElement;
          option.click();
          fixture.detectChanges();
          await fixture.whenRenderingDone();
        };

        fixture.componentInstance.foods = [{value: 'salad-8', viewValue: 'Salad'}];
        fixture.changeDetectorRef.markForCheck();
        fixture.detectChanges();
        await selectFirstOption();

        expect(spy).toHaveBeenCalledTimes(1);

        fixture.componentInstance.foods = [{value: 'fruit-9', viewValue: 'Fruit'}];
        fixture.changeDetectorRef.markForCheck();
        fixture.detectChanges();
        await selectFirstOption();

        expect(spy).toHaveBeenCalledTimes(2);

        subscription!.unsubscribe();
      });

      it('should not indicate programmatic value changes as user interactions', () => {
        const fixture = createComponent(BasicSelect);
        const events: MatOptionSelectionChange[] = [];
        const subscription = fixture.componentInstance.select.optionSelectionChanges.subscribe(
          (event: MatOptionSelectionChange) => events.push(event),
        );

        fixture.componentInstance.control.setValue('eggs-5');
        fixture.detectChanges();

        expect(events.map(event => event.isUserInput)).toEqual([false]);

        subscription.unsubscribe();
      });

      function createComponent<T>(component: Type<T>): ComponentFixture<T> {
        const fixture = TestBed.createComponent(component);
        fixture.detectChanges();
        trigger = fixture.debugElement.query(By.css('.mat-mdc-select-trigger'))!.nativeElement;
        formField = fixture.debugElement.query(By.css('.mat-mdc-form-field'))!.nativeElement;
        label = formField.querySelector('label')!;
        return fixture;
      }
    });

    describe('forms integration', () => {
      let fixture: ComponentFixture<BasicSelect>;
      let trigger: HTMLElement;

      beforeEach(() => {
        fixture = TestBed.createComponent(BasicSelect);
        fixture.detectChanges();
        trigger = fixture.debugElement.query(By.css('.mat-mdc-select-trigger'))!.nativeElement;
      });

      it('should take an initial view value with reactive forms', () => {
        fixture.componentInstance.control = new FormControl('pizza-1');
        fixture.changeDetectorRef.markForCheck();
        fixture.detectChanges();

        const value = fixture.debugElement.query(By.css('.mat-mdc-select-value'))!;
        expect(value.nativeElement.textContent)
          .withContext(`Expected trigger to be populated by the control's initial value.`)
          .toContain('Pizza');

        trigger = fixture.debugElement.query(By.css('.mat-mdc-select-trigger'))!.nativeElement;
        trigger.click();
        fixture.detectChanges();

        const options = getOverlayHost(fixture)!.querySelectorAll(
          'mat-option',
        ) as NodeListOf<HTMLElement>;
        expect(options[1].classList)
          .withContext(`Expected option with the control's initial value to be selected.`)
          .toContain('mdc-list-item--selected');
      });

      it('should set the view value from the form', () => {
        let value = fixture.debugElement.query(By.css('.mat-mdc-select-value'))!;
        expect(value.nativeElement.textContent.trim()).toBe('Food');

        fixture.componentInstance.control.setValue('pizza-1');
        fixture.detectChanges();

        value = fixture.debugElement.query(By.css('.mat-mdc-select-value'))!;
        expect(value.nativeElement.textContent)
          .withContext(`Expected trigger to be populated by the control's new value.`)
          .toContain('Pizza');

        trigger.click();
        fixture.detectChanges();

        const options = getOverlayHost(fixture)!.querySelectorAll(
          'mat-option',
        ) as NodeListOf<HTMLElement>;
        expect(options[1].classList)
          .withContext(`Expected option with the control's new value to be selected.`)
          .toContain('mdc-list-item--selected');
      });

      it('should update the form value when the view changes', () => {
        expect(fixture.componentInstance.control.value)
          .withContext(`Expected the control's value to be empty initially.`)
          .toEqual(null);

        trigger.click();
        fixture.detectChanges();

        const option = getOverlayHost(fixture)?.querySelector('mat-option') as HTMLElement;
        option.click();
        fixture.detectChanges();

        expect(fixture.componentInstance.control.value)
          .withContext(`Expected control's value to be set to the new option.`)
          .toEqual('steak-0');
      });

      it('should clear the selection when a nonexistent option value is selected', () => {
        fixture.componentInstance.control.setValue('pizza-1');
        fixture.detectChanges();

        fixture.componentInstance.control.setValue('gibberish');
        fixture.detectChanges();

        const value = fixture.debugElement.query(By.css('.mat-mdc-select-value'))!;
        expect(value.nativeElement.textContent.trim())
          .withContext(`Expected trigger to show the placeholder.`)
          .toBe('Food');
        expect(trigger.textContent).not.toContain(
          'Pizza',
          `Expected trigger is cleared when option value is not found.`,
        );

        trigger.click();
        fixture.detectChanges();

        const options = getOverlayHost(fixture)!.querySelectorAll(
          'mat-option',
        ) as NodeListOf<HTMLElement>;
        expect(options[1].classList).not.toContain(
          'mdc-list-item--selected',
          `Expected option w/ the old value not to be selected.`,
        );
      });

      it('should clear the selection when the control is reset', () => {
        fixture.componentInstance.control.setValue('pizza-1');
        fixture.detectChanges();

        fixture.componentInstance.control.reset();
        fixture.detectChanges();

        const value = fixture.debugElement.query(By.css('.mat-mdc-select-value'))!;
        expect(value.nativeElement.textContent.trim())
          .withContext(`Expected trigger to show the placeholder.`)
          .toBe('Food');
        expect(trigger.textContent).not.toContain(
          'Pizza',
          `Expected trigger is cleared when option value is not found.`,
        );

        trigger.click();
        fixture.detectChanges();

        const options = getOverlayHost(fixture)!.querySelectorAll(
          'mat-option',
        ) as NodeListOf<HTMLElement>;
        expect(options[1].classList).not.toContain(
          'mdc-list-item--selected',
          `Expected option w/ the old value not to be selected.`,
        );
      });

      it('should set the control to touched when the select is blurred', () => {
        expect(fixture.componentInstance.control.touched)
          .withContext(`Expected the control to start off as untouched.`)
          .toEqual(false);

        trigger.click();
        dispatchFakeEvent(trigger, 'blur');
        fixture.detectChanges();

        expect(fixture.componentInstance.control.touched)
          .withContext(`Expected the control to stay untouched when menu opened.`)
          .toEqual(false);

        getBackdrop(fixture)!.click();
        dispatchFakeEvent(trigger, 'blur');
        fixture.detectChanges();

        expect(fixture.componentInstance.control.touched)
          .withContext(`Expected the control to be touched as soon as focus left the select.`)
          .toEqual(true);
      });

      it('should set the control to touched when the panel is closed', () => {
        expect(fixture.componentInstance.control.touched)
          .withContext('Expected the control to start off as untouched.')
          .toBe(false);

        trigger.click();
        dispatchFakeEvent(trigger, 'blur');
        fixture.detectChanges();

        expect(fixture.componentInstance.control.touched)
          .withContext('Expected the control to stay untouched when menu opened.')
          .toBe(false);

        fixture.componentInstance.select.close();
        fixture.detectChanges();

        expect(fixture.componentInstance.control.touched)
          .withContext('Expected the control to be touched when the panel was closed.')
          .toBe(true);
      });

      it('should not set touched when a disabled select is touched', () => {
        expect(fixture.componentInstance.control.touched)
          .withContext('Expected the control to start off as untouched.')
          .toBe(false);

        fixture.componentInstance.control.disable();
        dispatchFakeEvent(trigger, 'blur');

        expect(fixture.componentInstance.control.touched)
          .withContext('Expected the control to stay untouched.')
          .toBe(false);
      });

      it('should set the control to dirty when the select value changes in DOM', () => {
        expect(fixture.componentInstance.control.dirty)
          .withContext(`Expected control to start out pristine.`)
          .toEqual(false);

        trigger.click();
        fixture.detectChanges();

        const option = getOverlayHost(fixture)?.querySelector('mat-option') as HTMLElement;
        option.click();
        fixture.detectChanges();

        expect(fixture.componentInstance.control.dirty)
          .withContext(`Expected control to be dirty after value was changed by user.`)
          .toEqual(true);
      });

      it('should not set the control to dirty when the value changes programmatically', () => {
        expect(fixture.componentInstance.control.dirty)
          .withContext(`Expected control to start out pristine.`)
          .toEqual(false);

        fixture.componentInstance.control.setValue('pizza-1');

        expect(fixture.componentInstance.control.dirty)
          .withContext(`Expected control to stay pristine after programmatic change.`)
          .toEqual(false);
      });

      it('should set an asterisk after the label if control is required', () => {
        const label = fixture.nativeElement.querySelector('.mat-mdc-form-field label');

        expect(label.querySelector('.mat-mdc-form-field-required-marker'))
          .withContext(`Expected label not to have an asterisk, as control was not required.`)
          .toBeFalsy();

        fixture.componentInstance.isRequired = true;
        fixture.changeDetectorRef.markForCheck();
        fixture.detectChanges();

        expect(label.querySelector('.mat-mdc-form-field-required-marker'))
          .withContext(`Expected label to have an asterisk, as control was required.`)
          .toBeTruthy();
      });

      it('should propagate the value set through the `value` property to the form field', () => {
        const control = fixture.componentInstance.control;

        expect(control.value).toBeFalsy();

        fixture.componentInstance.select.value = 'pizza-1';
        fixture.changeDetectorRef.markForCheck();
        fixture.detectChanges();

        expect(control.value).toBe('pizza-1');
      });
    });

    describe('disabled behavior', () => {
      it('should disable itself when control is disabled programmatically', () => {
        const fixture = TestBed.createComponent(BasicSelect);
        fixture.detectChanges();

        fixture.componentInstance.control.disable();
        fixture.detectChanges();
        let trigger = fixture.debugElement.query(By.css('.mat-mdc-select-trigger'))!.nativeElement;
        expect(getComputedStyle(trigger).getPropertyValue('cursor'))
          .withContext(`Expected cursor to be default arrow on disabled control.`)
          .toEqual('default');

        trigger.click();
        fixture.detectChanges();

        expect(getOverlayHost(fixture)?.querySelector('.mat-mdc-select-panel'))
          .withContext(`Expected select panel to stay closed.`)
          .toBeFalsy();
        expect(fixture.componentInstance.select.panelOpen)
          .withContext(`Expected select panelOpen property to stay false.`)
          .toBe(false);

        fixture.componentInstance.control.enable();
        fixture.detectChanges();
        expect(getComputedStyle(trigger).getPropertyValue('cursor'))
          .withContext(`Expected cursor to be a pointer on enabled control.`)
          .toEqual('pointer');

        trigger.click();
        fixture.detectChanges();

        expect(getOverlayHost(fixture)?.querySelector('.mat-mdc-select-panel')?.textContent)
          .withContext(`Expected select panel to open normally on re-enabled control`)
          .toContain('Steak');
        expect(fixture.componentInstance.select.panelOpen)
          .withContext(`Expected select panelOpen property to become true.`)
          .toBe(true);
      });

      it('should keep the disabled state in sync if the form group is swapped and disabled at the same time', () => {
        const fixture = TestBed.createComponent(SelectInsideDynamicFormGroup);
        fixture.detectChanges();
        const instance = fixture.componentInstance;

        expect(instance.select.disabled).toBe(false);

        instance.assignGroup(true);
        fixture.detectChanges();

        expect(instance.select.disabled).toBe(true);
      });
    });

    describe('keyboard scrolling', () => {
      let host: HTMLElement;
      let panel: HTMLElement;

      it('should not scroll to options that are completely in the view', () => {
        createComponent();
        const initialScrollPosition = panel.scrollTop;

        [1, 2, 3].forEach(() => {
          dispatchKeyboardEvent(host, 'keydown', DOWN_ARROW);
        });

        expect(panel.scrollTop)
          .withContext('Expected scroll position not to change')
          .toBe(initialScrollPosition);
      });

      it('should scroll down to the active option', () => {
        createComponent();

        for (let i = 0; i < 15; i++) {
          dispatchKeyboardEvent(host, 'keydown', DOWN_ARROW);
        }

        // <top padding> + <option index * height> - <panel height> = 8 + 16 * 48 - 275 = 501
        expect(panel.scrollTop).withContext('Expected scroll to be at the 16th option.').toBe(501);
      });

      it('should scroll up to the active option', () => {
        const fixture = createComponent();

        // Scroll to the bottom.
        for (let i = 0; i < fixture.componentInstance.foods.length; i++) {
          dispatchKeyboardEvent(host, 'keydown', DOWN_ARROW);
        }

        for (let i = 0; i < 20; i++) {
          dispatchKeyboardEvent(host, 'keydown', UP_ARROW);
        }

        // <top padding> + <option index * height> = 8 + 9 * 48 = 440
        expect(panel.scrollTop).withContext('Expected scroll to be at the 9th option.').toBe(440);
      });

      it('should skip option group labels', () => {
        const groupFixture = TestBed.createComponent(SelectWithGroups);

        groupFixture.detectChanges();
        groupFixture.componentInstance.select.open();
        groupFixture.detectChanges();

        host = groupFixture.debugElement.query(By.css('mat-select'))!.nativeElement;
        panel = getOverlayHost(groupFixture)!.querySelector(
          '.mat-mdc-select-panel',
        )! as HTMLElement;

        for (let i = 0; i < 8; i++) {
          dispatchKeyboardEvent(host, 'keydown', DOWN_ARROW);
        }

        // <top padding> + <(option index + group labels) * height> - <panel height> =
        //    8 + (8 + 3) * 48 - 275 = 309
        expect(panel.scrollTop).withContext('Expected scroll to be at the 9th option.').toBe(309);
      });

      it('should scroll to the top when pressing HOME', () => {
        const fixture = createComponent();

        for (let i = 0; i < 20; i++) {
          dispatchKeyboardEvent(host, 'keydown', DOWN_ARROW);
          fixture.detectChanges();
        }

        expect(panel.scrollTop)
          .withContext('Expected panel to be scrolled down.')
          .toBeGreaterThan(0);

        dispatchKeyboardEvent(host, 'keydown', HOME);
        fixture.detectChanges();

        // 8px is the top padding of the panel.
        expect(panel.scrollTop).withContext('Expected panel to be scrolled to the top').toBe(8);
      });

      it('should scroll to the bottom of the panel when pressing END', () => {
        const fixture = createComponent();

        dispatchKeyboardEvent(host, 'keydown', END);
        fixture.detectChanges();

        // <top padding> + <option amount> * <option height> - <panel height> =
        //    8 + 30 * 48 - 275 = 1173
        expect(panel.scrollTop)
          .withContext('Expected panel to be scrolled to the bottom')
          .toBe(1173);
      });

      it('should scroll 10 to the top or to first element when pressing PAGE_UP', () => {
        const fixture = createComponent();

        for (let i = 0; i < 18; i++) {
          dispatchKeyboardEvent(host, 'keydown', DOWN_ARROW);
          fixture.detectChanges();
        }

        expect(panel.scrollTop)
          .withContext('Expected panel to be scrolled down.')
          .toBeGreaterThan(0);

        expect(fixture.componentInstance.select._keyManager.activeItemIndex).toBe(18);

        dispatchKeyboardEvent(host, 'keydown', PAGE_UP);
        fixture.detectChanges();

        //  <top padding> + <option amount> * <option height>
        // 8 + 8 × 48
        expect(panel.scrollTop).withContext('Expected panel to be scrolled to the top').toBe(392);
        expect(fixture.componentInstance.select._keyManager.activeItemIndex).toBe(8);

        dispatchKeyboardEvent(host, 'keydown', PAGE_UP);
        fixture.detectChanges();

        // 8px is the top padding of the panel.
        expect(panel.scrollTop).withContext('Expected panel to be scrolled to the top').toBe(8);
        expect(fixture.componentInstance.select._keyManager.activeItemIndex).toBe(0);
      });

      it('should scroll 10 to the bottom of the panel when pressing PAGE_DOWN', () => {
        const fixture = createComponent();

        dispatchKeyboardEvent(host, 'keydown', PAGE_DOWN);
        fixture.detectChanges();

        // <top padding> + <option amount> * <option height> - <panel height> =
        //    8 + 11 * 48 - 275 = 261
        expect(panel.scrollTop)
          .withContext('Expected panel to be scrolled 10 to the bottom')
          .toBe(261);
        expect(fixture.componentInstance.select._keyManager.activeItemIndex).toBe(10);

        dispatchKeyboardEvent(host, 'keydown', PAGE_DOWN);
        fixture.detectChanges();

        // <top padding> + <option amount> * <option height> - <panel height> =
        //    8 + 21 * 48 - 275 = 741
        expect(panel.scrollTop)
          .withContext('Expected panel to be scrolled 10 to the bottom')
          .toBe(741);
        expect(fixture.componentInstance.select._keyManager.activeItemIndex).toBe(20);

        dispatchKeyboardEvent(host, 'keydown', PAGE_DOWN);
        fixture.detectChanges();

        // <top padding> + <option amount> * <option height> - <panel height> =
        //    8 + 30 * 48 - 275 = 1173
        expect(panel.scrollTop)
          .withContext('Expected panel to be scrolled 10 to the bottom')
          .toBe(1173);
        expect(fixture.componentInstance.select._keyManager.activeItemIndex).toBe(29);
      });

      it('should scroll to the active option when typing', async () => {
        const fixture = createComponent();

        for (let i = 0; i < 15; i++) {
          // Press the letter 'o' 15 times since all the options are named 'Option <index>'
          dispatchEvent(host, createKeyboardEvent('keydown', 79, 'o'));
          fixture.detectChanges();
          await wait(DEFAULT_TYPEAHEAD_DEBOUNCE_INTERVAL);
        }

        // <top padding> + <option index * height> - <panel height> = 8 + 16 * 48 - 275 = 501
        expect(panel.scrollTop).withContext('Expected scroll to be at the 16th option.').toBe(501);
      });

      it('should scroll to top when going to first option in top group', () => {
        const groupFixture = TestBed.createComponent(SelectWithGroups);
        groupFixture.detectChanges();
        groupFixture.componentInstance.select.open();
        groupFixture.detectChanges();

        host = groupFixture.debugElement.query(By.css('mat-select'))!.nativeElement;
        panel = getOverlayHost(groupFixture)!.querySelector(
          '.mat-mdc-select-panel',
        )! as HTMLElement;

        for (let i = 0; i < 5; i++) {
          dispatchKeyboardEvent(host, 'keydown', DOWN_ARROW);
        }

        expect(panel.scrollTop).toBeGreaterThan(0);

        for (let i = 0; i < 5; i++) {
          dispatchKeyboardEvent(host, 'keydown', UP_ARROW);
        }

        expect(panel.scrollTop).toBe(0);
      });

      function createComponent() {
        const fixture = TestBed.createComponent(BasicSelect);

        fixture.componentInstance.foods = [];

        for (let i = 0; i < 30; i++) {
          fixture.componentInstance.foods.push({value: `value-${i}`, viewValue: `Option ${i}`});
        }

        fixture.changeDetectorRef.markForCheck();
        fixture.detectChanges();
        fixture.componentInstance.select.open();
        fixture.detectChanges();
        fixture.detectChanges();

        host = fixture.debugElement.query(By.css('mat-select'))!.nativeElement;
        panel = getOverlayHost(fixture)!.querySelector('.mat-mdc-select-panel')! as HTMLElement;
        return fixture;
      }
    });
  });

  describe('when initialized without options', () => {
    it('should select the proper option when option list is initialized later', async () => {
      const fixture = TestBed.createComponent(SelectInitWithoutOptions);
      const instance = fixture.componentInstance;

      fixture.detectChanges();
      await fixture.whenRenderingDone();

      // Wait for the initial writeValue promise.
      expect(instance.select.selected).toBeFalsy();

      instance.addOptions();
      fixture.changeDetectorRef.markForCheck();
      fixture.detectChanges();
      await fixture.whenRenderingDone();

      // Wait for the next writeValue promise.
      expect(instance.select.selected).toBe(instance.options.toArray()[1]);
    });
  });

  describe('with a selectionChange event handler', () => {
    let fixture: ComponentFixture<SelectWithChangeEvent>;
    let trigger: HTMLElement;

    beforeEach(() => {
      fixture = TestBed.createComponent(SelectWithChangeEvent);
      fixture.detectChanges();

      trigger = fixture.debugElement.query(By.css('.mat-mdc-select-trigger'))!.nativeElement;
    });

    it('should emit an event when the selected option has changed', () => {
      trigger.click();
      fixture.detectChanges();

      (getOverlayHost(fixture)?.querySelector('mat-option') as HTMLElement).click();

      expect(fixture.componentInstance.changeListener).toHaveBeenCalled();
    });

    it('should not emit multiple change events for the same option', () => {
      trigger.click();
      fixture.detectChanges();

      const option = getOverlayHost(fixture)?.querySelector('mat-option') as HTMLElement;

      option.click();
      option.click();

      expect(fixture.componentInstance.changeListener).toHaveBeenCalledTimes(1);
    });

    it('should only emit one event when pressing arrow keys on closed select', () => {
      const select = fixture.debugElement.query(By.css('mat-select'))!.nativeElement;
      dispatchKeyboardEvent(select, 'keydown', DOWN_ARROW);

      expect(fixture.componentInstance.changeListener).toHaveBeenCalledTimes(1);
    });
  });

  describe('with ngModel', () => {
    it('should disable itself when control is disabled using the property', () => {
      const fixture = TestBed.createComponent(NgModelSelect);
      fixture.detectChanges();

      fixture.componentInstance.isDisabled = true;
      fixture.changeDetectorRef.markForCheck();
      fixture.detectChanges();

      fixture.detectChanges();
      const trigger = fixture.debugElement.query(By.css('.mat-mdc-select-trigger'))!.nativeElement;
      expect(getComputedStyle(trigger).getPropertyValue('cursor'))
        .withContext(`Expected cursor to be default arrow on disabled control.`)
        .toEqual('default');

      trigger.click();
      fixture.detectChanges();

      expect(getOverlayHost(fixture)?.querySelector('.mat-mdc-select-panel'))
        .withContext(`Expected select panel to stay closed.`)
        .toBeFalsy();
      expect(fixture.componentInstance.select.panelOpen)
        .withContext(`Expected select panelOpen property to stay false.`)
        .toBe(false);

      fixture.componentInstance.isDisabled = false;
      fixture.changeDetectorRef.markForCheck();
      fixture.detectChanges();

      fixture.detectChanges();
      expect(getComputedStyle(trigger).getPropertyValue('cursor'))
        .withContext(`Expected cursor to be a pointer on enabled control.`)
        .toEqual('pointer');

      trigger.click();
      fixture.detectChanges();

      expect(getOverlayHost(fixture)?.querySelector('.mat-mdc-select-panel')?.textContent)
        .withContext(`Expected select panel to open normally on re-enabled control`)
        .toContain('Steak');
      expect(fixture.componentInstance.select.panelOpen)
        .withContext(`Expected select panelOpen property to become true.`)
        .toBe(true);
    });
  });

  describe('with ngIf', () => {
    it('should handle nesting in an ngIf', async () => {
      const fixture = TestBed.createComponent(NgIfSelect);
      fixture.detectChanges();

      fixture.componentInstance.isShowing = true;
      fixture.changeDetectorRef.markForCheck();
      fixture.detectChanges();

      const formField = fixture.debugElement.query(By.css('.mat-mdc-form-field'))!.nativeElement;
      const trigger = formField.querySelector('.mat-mdc-select-trigger');
      formField.style.width = '300px';

      trigger.click();
      await fixture.whenRenderingDone();
      fixture.detectChanges();

      const value = fixture.debugElement.query(By.css('.mat-mdc-select-value'))!;
      expect(value.nativeElement.textContent)
        .withContext(`Expected trigger to be populated by the control's initial value.`)
        .toContain('Pizza');

      const pane = getOverlayHost(fixture)!.querySelector('.cdk-overlay-pane') as HTMLElement;
      expect(pane.style.width).toEqual('300px');

      expect(fixture.componentInstance.select.panelOpen).toBe(true);
      expect(pane.textContent).toContain('Steak');
      expect(pane.textContent).toContain('Pizza');
      expect(pane.textContent).toContain('Tacos');
    });
  });

  describe('with multiple mat-select elements in one view', () => {
    let fixture: ComponentFixture<ManySelects>;
    let triggers: DebugElement[];
    let options: NodeListOf<HTMLElement>;

    beforeEach(() => {
      fixture = TestBed.createComponent(ManySelects);
      fixture.detectChanges();
      triggers = fixture.debugElement.queryAll(By.css('.mat-mdc-select-trigger'));

      triggers[0].nativeElement.click();
      fixture.detectChanges();

      options = getOverlayHost(fixture)!.querySelectorAll('mat-option') as NodeListOf<HTMLElement>;
    });

    it('should set the option id', () => {
      let firstOptionID = options[0].id;

      expect(options[0].id)
        .withContext(`Expected option ID to have the correct prefix.`)
        .toContain('mat-option');
      expect(options[0].id).not.toEqual(options[1].id, `Expected option IDs to be unique.`);

      getBackdrop(fixture)!.click();
      fixture.detectChanges();

      triggers[1].nativeElement.click();
      fixture.detectChanges();

      options = getOverlayHost(fixture)!.querySelectorAll('mat-option') as NodeListOf<HTMLElement>;
      expect(options[0].id)
        .withContext(`Expected option ID to have the correct prefix.`)
        .toContain('mat-option');
      expect(options[0].id).not.toEqual(firstOptionID, `Expected option IDs to be unique.`);
      expect(options[0].id).not.toEqual(options[1].id, `Expected option IDs to be unique.`);
    });
  });

  describe('with floatLabel', () => {
    it('should be able to always float the label', () => {
      const fixture = TestBed.createComponent(FloatLabelSelect);
      fixture.detectChanges();
      const label = fixture.nativeElement.querySelector('.mat-mdc-form-field label');

      expect(fixture.componentInstance.control.value).toBeFalsy();

      fixture.componentInstance.floatLabel = 'always';
      fixture.changeDetectorRef.markForCheck();
      fixture.detectChanges();

      expect(label.classList.contains('mdc-floating-label--float-above'))
        .withContext('Label should be floating')
        .toBe(true);
    });

    it('should default to global floating label type', () => {
      TestBed.resetTestingModule();
      TestBed.configureTestingModule({
        providers: [{provide: MAT_FORM_FIELD_DEFAULT_OPTIONS, useValue: {floatLabel: 'always'}}],
      });

      const fixture = TestBed.createComponent(FloatLabelSelect);
      fixture.componentInstance.floatLabel = null!;
      fixture.changeDetectorRef.markForCheck();
      fixture.detectChanges();
      const label = fixture.nativeElement.querySelector('.mat-mdc-form-field label');

      expect(label.classList.contains('mdc-floating-label--float-above'))
        .withContext('Label should be floating')
        .toBe(true);
    });

    it('should float the label on focus if it has a placeholder', () => {
      const fixture = TestBed.createComponent(FloatLabelSelect);
      fixture.detectChanges();
      expect(fixture.componentInstance.placeholder).toBeTruthy();

      fixture.componentInstance.floatLabel = 'auto';
      fixture.changeDetectorRef.markForCheck();
      fixture.detectChanges();

      dispatchFakeEvent(fixture.nativeElement.querySelector('.mat-mdc-select'), 'focus');
      fixture.detectChanges();

      const label = fixture.nativeElement.querySelector('.mat-mdc-form-field label');
      expect(label.classList.contains('mdc-floating-label--float-above'))
        .withContext('Label should be floating')
        .toBe(true);
    });
  });

  describe('with a sibling component that throws an error', () => {
    it('should not crash the browser when a sibling throws an error on init', () => {
      // Note that this test can be considered successful if the error being thrown didn't
      // end up crashing the testing setup altogether.
      expect(() => {
        TestBed.createComponent(SelectWithErrorSibling).detectChanges();
      }).toThrowError(new RegExp('Oh no!', 'g'));
    });
  });

  describe('with tabindex', () => {
    it('should be able to set the tabindex via the native attribute', () => {
      const fixture = TestBed.createComponent(SelectWithPlainTabindex);
      fixture.detectChanges();

      const select = fixture.debugElement.query(By.css('mat-select'))!.nativeElement;
      expect(select.getAttribute('tabindex')).toBe('5');
    });
  });

  describe('change events', () => {
    it('should complete the stateChanges stream on destroy', () => {
      const fixture = TestBed.createComponent(SelectWithPlainTabindex);
      fixture.detectChanges();

      const debugElement = fixture.debugElement.query(By.directive(MatSelect))!;
      const select = debugElement.componentInstance;

      const spy = jasmine.createSpy('stateChanges complete');
      const subscription = select.stateChanges.subscribe(undefined, undefined, spy);

      fixture.destroy();
      expect(spy).toHaveBeenCalled();
      subscription.unsubscribe();
    });
  });

  describe('when initially hidden', () => {
    it('should set the width of the overlay if the element was hidden initially', () => {
      const fixture = TestBed.createComponent(BasicSelectInitiallyHidden);
      fixture.detectChanges();

      const formField = fixture.debugElement.query(By.css('.mat-mdc-form-field'))!.nativeElement;
      const trigger = formField.querySelector('.mat-mdc-select-trigger');
      formField.style.width = '300px';
      fixture.componentInstance.isVisible = true;
      fixture.changeDetectorRef.markForCheck();
      fixture.detectChanges();

      trigger.click();
      fixture.detectChanges();

      const pane = getOverlayHost(fixture)!.querySelector('.cdk-overlay-pane') as HTMLElement;
      expect(pane.style.width).toBe('300px');
    });
  });

  describe('with no placeholder', () => {
    it('should set the width of the overlay if there is no placeholder', () => {
      const fixture = TestBed.createComponent(BasicSelectNoPlaceholder);

      fixture.detectChanges();
      const trigger = fixture.debugElement.query(By.css('.mat-mdc-select-trigger'))!.nativeElement;

      trigger.click();
      fixture.detectChanges();

      const pane = getOverlayHost(fixture)!.querySelector('.cdk-overlay-pane') as HTMLElement;
      expect(parseInt(pane.style.width as string)).toBeGreaterThan(0);
    });
  });

  describe('with theming', () => {
    let fixture: ComponentFixture<BasicSelectWithTheming>;

    beforeEach(() => {
      fixture = TestBed.createComponent(BasicSelectWithTheming);
      fixture.detectChanges();
    });

    it('should transfer the theme to the select panel', () => {
      fixture.componentInstance.theme = 'warn';
      fixture.changeDetectorRef.markForCheck();
      fixture.detectChanges();

      fixture.componentInstance.select.open();
      fixture.detectChanges();

      const panel = getOverlayHost(fixture)!.querySelector('.mat-mdc-select-panel')! as HTMLElement;
      expect(panel.classList).toContain('mat-warn');
    });
  });

  describe('when invalid inside a form', () => {
    it('should not throw SelectionModel errors in addition to ngModel errors', () => {
      const fixture = TestBed.createComponent(InvalidSelectInForm);

      // The first change detection run will throw the "ngModel is missing a name" error.
      expect(() => fixture.detectChanges()).toThrowError(/the name attribute must be set/g);
      fixture.changeDetectorRef.markForCheck();

      // The second run shouldn't throw selection-model related errors.
      expect(() => fixture.detectChanges()).not.toThrow();
    });
  });

  describe('with ngModel using compareWith', () => {
    let fixture: ComponentFixture<NgModelCompareWithSelect>;
    let instance: NgModelCompareWithSelect;

    beforeEach(async () => {
      fixture = TestBed.createComponent(NgModelCompareWithSelect);
      instance = fixture.componentInstance;
      fixture.changeDetectorRef.markForCheck();
      fixture.detectChanges();
    });

    describe('comparing by value', () => {
      it('should have a selection', async () => {
        const selectedOption = instance.select.selected as MatOption;
        expect(selectedOption.value.value).toEqual('pizza-1');
      });

      it('should update when making a new selection', () => {
        instance.options.last._selectViaInteraction();
        fixture.detectChanges();

        const selectedOption = instance.select.selected as MatOption;
        expect(instance.selectedFood.value).toEqual('tacos-2');
        expect(selectedOption.value.value).toEqual('tacos-2');
      });
    });

    describe('comparing by reference', () => {
      beforeEach(async () => {
        spyOn(instance, 'compareByReference').and.callThrough();
        instance.useCompareByReference();
        fixture.changeDetectorRef.markForCheck();
        fixture.detectChanges();
      });

      it('should use the comparator', () => {
        expect(instance.compareByReference).toHaveBeenCalled();
      });

      it('should initialize with no selection despite having a value', () => {
        expect(instance.selectedFood.value).toBe('pizza-1');
        expect(instance.select.selected).toBeUndefined();
      });

      it('should not update the selection if value is copied on change', async () => {
        instance.options.first._selectViaInteraction();
        fixture.detectChanges();
        await fixture.whenRenderingDone();

        expect(instance.selectedFood.value).toEqual('steak-0');
        expect(instance.select.selected).toBeUndefined();
      });

      it('should throw an error when using a non-function comparator', () => {
        instance.useNullComparator();

        expect(() => {
          fixture.changeDetectorRef.markForCheck();
          fixture.detectChanges();
        }).toThrowError(wrappedErrorMessage(getMatSelectNonFunctionValueError()));
      });
    });
  });

  describe(`when the select's value is accessed on initialization`, () => {
    it('should not throw when trying to access the selected value on init in the view', () => {
      expect(() => {
        TestBed.createComponent(SelectEarlyAccessSibling).detectChanges();
      }).not.toThrow();
    });

    it('should not throw when reading selected value programmatically in single selection mode', () => {
      expect(() => {
        const fixture = TestBed.createComponent(SelectEarlyAccessSibling);
        const select = fixture.debugElement.query(By.directive(MatSelect)).componentInstance;
        // We're checking that accessing the getter won't throw.
        select.multiple = false;
        return select.selected;
      }).not.toThrow();
    });

    it('should not throw when reading selected value programmatically in multi selection mode', () => {
      expect(() => {
        const fixture = TestBed.createComponent(SelectEarlyAccessSibling);
        const select = fixture.debugElement.query(By.directive(MatSelect)).componentInstance;
        // We're checking that accessing the getter won't throw.
        select.multiple = true;
        return select.selected;
      }).not.toThrow();
    });
  });

  describe('with ngIf and mat-label', () => {
    it('should not throw when using ngIf on a select with an associated label', () => {
      expect(() => {
        const fixture = TestBed.createComponent(SelectWithNgIfAndLabel);
        fixture.detectChanges();
      }).not.toThrow();
    });
  });

  describe('inside of a form group', () => {
    let testComponent: SelectInsideFormGroup;
    let select: HTMLElement;

    it('should not set the invalid class on a clean select', () => {
      createComponent();

      expect(testComponent.formGroup.untouched)
        .withContext('Expected the form to be untouched.')
        .toBe(true);
      expect(testComponent.formControl.invalid)
        .withContext('Expected form control to be invalid.')
        .toBe(true);
      expect(select.classList).not.toContain(
        'mat-mdc-select-invalid',
        'Expected select not to appear invalid.',
      );
      expect(select.getAttribute('aria-invalid'))
        .withContext('Expected aria-invalid to be set to false.')
        .toBe('false');
    });

    it('should appear as invalid if it becomes touched', () => {
      const fixture = createComponent();

      expect(select.classList).not.toContain(
        'mat-mdc-select-invalid',
        'Expected select not to appear invalid.',
      );
      expect(select.getAttribute('aria-invalid'))
        .withContext('Expected aria-invalid to be set to false.')
        .toBe('false');

      testComponent.formControl.markAsTouched();
      fixture.detectChanges();

      expect(select.classList)
        .withContext('Expected select to appear invalid.')
        .toContain('mat-mdc-select-invalid');
      expect(select.getAttribute('aria-invalid'))
        .withContext('Expected aria-invalid to be set to true.')
        .toBe('true');
    });

    it('should not have the invalid class when the select becomes valid', () => {
      const fixture = createComponent();

      testComponent.formControl.markAsTouched();
      fixture.detectChanges();

      expect(select.classList)
        .withContext('Expected select to appear invalid.')
        .toContain('mat-mdc-select-invalid');
      expect(select.getAttribute('aria-invalid'))
        .withContext('Expected aria-invalid to be set to true.')
        .toBe('true');

      testComponent.formControl.setValue('pizza-1');
      fixture.detectChanges();

      expect(select.classList).not.toContain(
        'mat-mdc-select-invalid',
        'Expected select not to appear invalid.',
      );
      expect(select.getAttribute('aria-invalid'))
        .withContext('Expected aria-invalid to be set to false.')
        .toBe('false');
    });

    it('should appear as invalid when the parent form group is submitted', () => {
      const fixture = createComponent();

      expect(select.classList).not.toContain(
        'mat-mdc-select-invalid',
        'Expected select not to appear invalid.',
      );
      expect(select.getAttribute('aria-invalid'))
        .withContext('Expected aria-invalid to be set to false.')
        .toBe('false');

      dispatchFakeEvent(fixture.debugElement.query(By.css('form'))!.nativeElement, 'submit');
      fixture.detectChanges();

      expect(select.classList)
        .withContext('Expected select to appear invalid.')
        .toContain('mat-mdc-select-invalid');
      expect(select.getAttribute('aria-invalid'))
        .withContext('Expected aria-invalid to be set to true.')
        .toBe('true');
    });

    it('should render the error messages when the parent form is submitted', () => {
      const fixture = createComponent();
      const debugEl = fixture.debugElement.nativeElement;

      expect(debugEl.querySelectorAll('mat-error').length)
        .withContext('Expected no error messages')
        .toBe(0);

      dispatchFakeEvent(fixture.debugElement.query(By.css('form'))!.nativeElement, 'submit');
      fixture.detectChanges();

      expect(debugEl.querySelectorAll('mat-error').length)
        .withContext('Expected one error message')
        .toBe(1);
    });

    it('should override error matching behavior via injection token', () => {
      const errorStateMatcher: ErrorStateMatcher = {
        isErrorState: jasmine.createSpy('error state matcher').and.returnValue(true),
      };

      TestBed.resetTestingModule().configureTestingModule({
        providers: [{provide: ErrorStateMatcher, useValue: errorStateMatcher}],
      });

      const errorFixture = TestBed.createComponent(SelectInsideFormGroup);
      const component = errorFixture.componentInstance;

      errorFixture.detectChanges();

      expect(component.select.errorState).toBe(true);
      expect(errorStateMatcher.isErrorState).toHaveBeenCalled();
    });

    it('should notify that the state changed when the options have changed', async () => {
      const fixture = createComponent();

      testComponent.formControl.setValue('pizza-1');
      fixture.detectChanges();

      const spy = jasmine.createSpy('stateChanges spy');
      const subscription = testComponent.select.stateChanges.subscribe(spy);

      testComponent.options = [];
      fixture.changeDetectorRef.markForCheck();
      fixture.detectChanges();
      await fixture.whenRenderingDone();

      expect(spy).toHaveBeenCalled();
      subscription.unsubscribe();
    });

    it('should set an asterisk after the label if the FormControl is required', () => {
      const fixture = createComponent();
      const label = fixture.nativeElement.querySelector('.mat-mdc-form-field label');
      expect(label.querySelector('.mat-mdc-form-field-required-marker')).toBeTruthy();
    });

    function createComponent() {
      const fixture = TestBed.createComponent(SelectInsideFormGroup);
      fixture.detectChanges();
      testComponent = fixture.componentInstance;
      select = fixture.debugElement.query(By.css('mat-select'))!.nativeElement;
      return fixture;
    }
  });

  describe('with custom error behavior', () => {
    it('should be able to override the error matching behavior via an @Input', () => {
      const fixture = TestBed.createComponent(CustomErrorBehaviorSelect);
      const component = fixture.componentInstance;
      const matcher = jasmine.createSpy('error state matcher').and.returnValue(true);

      fixture.detectChanges();

      expect(component.control.invalid).toBe(false);
      expect(component.select.errorState).toBe(false);

      fixture.componentInstance.errorStateMatcher = {isErrorState: matcher};
      fixture.changeDetectorRef.markForCheck();
      fixture.detectChanges();

      expect(component.select.errorState).toBe(true);
      expect(matcher).toHaveBeenCalled();
    });
  });

  describe('with preselected array values', () => {
    it('should be able to preselect an array value in single-selection mode', async () => {
      const fixture = TestBed.createComponent(SingleSelectWithPreselectedArrayValues);
      fixture.detectChanges();
      await fixture.whenRenderingDone();
      fixture.detectChanges();

      const trigger = fixture.debugElement.query(By.css('.mat-mdc-select-trigger'))!.nativeElement;

      expect(trigger.textContent).toContain('Pizza');
      expect(fixture.componentInstance.options.toArray()[1].selected).toBe(true);
    });
  });

  describe('with custom value accessor', () => {
    it('should support use inside a custom value accessor', () => {
      const fixture = TestBed.createComponent(CompWithCustomSelect);
      spyOn(fixture.componentInstance.customAccessor, 'writeValue');
      fixture.detectChanges();

      expect(fixture.componentInstance.customAccessor.select.ngControl)
        .withContext('Expected mat-select NOT to inherit control from parent value accessor.')
        .toBeFalsy();
      expect(fixture.componentInstance.customAccessor.writeValue).toHaveBeenCalled();
    });
  });

  describe('with a falsy value', () => {
    it('should be able to programmatically select a falsy option', () => {
      const fixture = TestBed.createComponent(FalsyValueSelect);

      fixture.detectChanges();
      fixture.debugElement.query(By.css('.mat-mdc-select-trigger'))!.nativeElement.click();
      fixture.componentInstance.control.setValue(0);
      fixture.detectChanges();

      expect(fixture.componentInstance.options.first.selected)
        .withContext('Expected first option to be selected')
        .toBe(true);
      expect(getOverlayHost(fixture)!.querySelectorAll('mat-option')[0].classList)
        .withContext('Expected first option to be selected')
        .toContain('mdc-list-item--selected');
    });
  });

  describe('with OnPush', () => {
    it('should set the trigger text based on the value when initialized', async () => {
      const fixture = TestBed.createComponent(BasicSelectOnPushPreselected);

      fixture.detectChanges();
      await fixture.whenRenderingDone();

      const trigger = fixture.debugElement.query(By.css('.mat-mdc-select-trigger'))!.nativeElement;

      fixture.detectChanges();

      expect(trigger.textContent).toContain('Pizza');
    });

    it('should update the trigger based on the value', () => {
      const fixture = TestBed.createComponent(BasicSelectOnPush);
      fixture.detectChanges();
      const trigger = fixture.debugElement.query(By.css('.mat-mdc-select-trigger'))!.nativeElement;

      fixture.componentInstance.control.setValue('pizza-1');
      fixture.detectChanges();

      expect(trigger.textContent).toContain('Pizza');

      fixture.componentInstance.control.reset();
      fixture.detectChanges();

      expect(trigger.textContent).not.toContain('Pizza');
    });

    it('should sync up the form control value with the component value', () => {
      const fixture = TestBed.createComponent(BasicSelectOnPushPreselected);
      fixture.detectChanges();

      expect(fixture.componentInstance.control.value).toBe('pizza-1');
      expect(fixture.componentInstance.select.value).toBe('pizza-1');
    });
  });

  describe('with custom trigger', () => {
    it('should allow the user to customize the label', () => {
      const fixture = TestBed.createComponent(SelectWithCustomTrigger);
      fixture.detectChanges();

      fixture.componentInstance.control.setValue('pizza-1');
      fixture.detectChanges();

      const label = fixture.debugElement.query(By.css('.mat-mdc-select-value'))!.nativeElement;

      expect(label.textContent)
        .withContext('Expected the displayed text to be "Pizza" in reverse.')
        .toContain('azziP');
    });
  });

  describe('when reseting the value by setting null or undefined', () => {
    let fixture: ComponentFixture<ResetValuesSelect>;
    let trigger: HTMLElement;
    let formField: HTMLElement;
    let options: NodeListOf<HTMLElement>;
    let label: HTMLLabelElement;

    beforeEach(() => {
      fixture = TestBed.createComponent(ResetValuesSelect);
      fixture.detectChanges();
      trigger = fixture.debugElement.query(By.css('.mat-mdc-select-trigger'))!.nativeElement;
      formField = fixture.debugElement.query(By.css('.mat-mdc-form-field'))!.nativeElement;
      label = formField.querySelector('label')!;

      trigger.click();
      fixture.detectChanges();

      options = getOverlayHost(fixture)!.querySelectorAll('mat-option') as NodeListOf<HTMLElement>;
      options[0].click();
      fixture.detectChanges();
    });

    it('should reset when an option with an undefined value is selected', () => {
      options[4].click();
      fixture.detectChanges();

      expect(fixture.componentInstance.control.value).toBeUndefined();
      expect(fixture.componentInstance.select.selected).toBeFalsy();
      expect(label.classList).not.toContain('mdc-floating-label--float-above');
      expect(trigger.textContent).not.toContain('Undefined');
    });

    it('should reset when an option with a null value is selected', () => {
      options[5].click();
      fixture.detectChanges();

      expect(fixture.componentInstance.control.value).toBeNull();
      expect(fixture.componentInstance.select.selected).toBeFalsy();
      expect(label.classList).not.toContain('mdc-floating-label--float-above');
      expect(trigger.textContent).not.toContain('Null');
    });

    it('should reset when a blank option is selected', () => {
      options[6].click();
      fixture.detectChanges();

      expect(fixture.componentInstance.control.value).toBeUndefined();
      expect(fixture.componentInstance.select.selected).toBeFalsy();
      expect(label.classList).not.toContain('mdc-floating-label--float-above');
      expect(trigger.textContent).not.toContain('None');
    });

    it('should not mark the reset option as selected', () => {
      options[5].click();
      fixture.detectChanges();

      fixture.componentInstance.select.open();
      fixture.detectChanges();

      expect(options[5].classList).not.toContain('mdc-list-item--selected');
    });

    it('should not reset when any other falsy option is selected when resetting value', () => {
      options[3].click();
      fixture.detectChanges();

      expect(fixture.componentInstance.control.value).toBe(false);
      expect(fixture.componentInstance.select.selected).toBeTruthy();
      expect(label.classList).toContain('mdc-floating-label--float-above');
      expect(trigger.textContent).toContain('Falsy');
    });

    it('should not consider the reset values as selected when resetting the form control', () => {
      expect(label.classList).toContain('mdc-floating-label--float-above');

      fixture.componentInstance.control.reset();
      fixture.detectChanges();

      expect(fixture.componentInstance.control.value).toBeNull();
      expect(fixture.componentInstance.select.selected).toBeFalsy();
      expect(label.classList).not.toContain('mdc-floating-label--float-above');
      expect(trigger.textContent).not.toContain('Null');
      expect(trigger.textContent).not.toContain('Undefined');
    });
  });

  describe('allowing selection of nullable options', () => {
    let fixture: ComponentFixture<ResetValuesSelect>;
    let trigger: HTMLElement;
    let formField: HTMLElement;
    let options: NodeListOf<HTMLElement>;
    let label: HTMLLabelElement;

    beforeEach(() => {
      fixture = TestBed.createComponent(ResetValuesSelect);
      fixture.componentInstance.canSelectNullableOptions = true;
      fixture.detectChanges();
      trigger = fixture.debugElement.query(By.css('.mat-mdc-select-trigger'))!.nativeElement;
      formField = fixture.debugElement.query(By.css('.mat-mdc-form-field'))!.nativeElement;
      label = formField.querySelector('label')!;

      trigger.click();
      fixture.detectChanges();

      options = getOverlayHost(fixture)!.querySelectorAll('mat-option') as NodeListOf<HTMLElement>;
      options[0].click();
      fixture.detectChanges();
    });

    it('should select an option with an undefined value', () => {
      options[4].click();
      fixture.detectChanges();

      expect(fixture.componentInstance.control.value).toBe(undefined);
      expect(fixture.componentInstance.select.selected).toBeTruthy();
      expect(label.classList).toContain('mdc-floating-label--float-above');
      expect(trigger.textContent).toContain('Undefined');
    });

    it('should select an option with a null value', () => {
      options[5].click();
      fixture.detectChanges();

      expect(fixture.componentInstance.control.value).toBe(null);
      expect(fixture.componentInstance.select.selected).toBeTruthy();
      expect(label.classList).toContain('mdc-floating-label--float-above');
      expect(trigger.textContent).toContain('Null');
    });

    it('should select a blank option', () => {
      options[6].click();
      fixture.detectChanges();

      expect(fixture.componentInstance.control.value).toBe(undefined);
      expect(fixture.componentInstance.select.selected).toBeTruthy();
      expect(label.classList).toContain('mdc-floating-label--float-above');
      expect(trigger.textContent).toContain('None');
    });

    it('should mark a nullable option as selected', () => {
      options[5].click();
      fixture.detectChanges();

      fixture.componentInstance.select.open();
      fixture.detectChanges();

      expect(options[5].classList).toContain('mdc-list-item--selected');
    });

    it('should not reset when any other falsy option is selected when allowing nullable options', () => {
      options[3].click();
      fixture.detectChanges();

      expect(fixture.componentInstance.control.value).toBe(false);
      expect(fixture.componentInstance.select.selected).toBeTruthy();
      expect(label.classList).toContain('mdc-floating-label--float-above');
      expect(trigger.textContent).toContain('Falsy');
    });

    it('should consider the nullable values as selected when resetting the form control', () => {
      expect(label.classList).toContain('mdc-floating-label--float-above');

      fixture.componentInstance.control.reset();
      fixture.detectChanges();

      expect(fixture.componentInstance.control.value).toBe(null);
      expect(fixture.componentInstance.select.selected).toBeTruthy();
      expect(label.classList).toContain('mdc-floating-label--float-above');
      expect(trigger.textContent).toContain('Null');
    });
  });

  describe('with reset option and a form control', () => {
    let fixture: ComponentFixture<SelectWithResetOptionAndFormControl>;
    let options: HTMLElement[];
    let trigger: HTMLElement;

    beforeEach(() => {
      fixture = TestBed.createComponent(SelectWithResetOptionAndFormControl);
      fixture.detectChanges();
      trigger = fixture.debugElement.query(By.css('.mat-mdc-select-trigger'))!.nativeElement;
      trigger.click();
      fixture.detectChanges();
      options = Array.from<HTMLElement>(getOverlayHost(fixture)!.querySelectorAll('mat-option'));
    });

    it('should set the select value', () => {
      fixture.componentInstance.control.setValue('a');
      fixture.detectChanges();
      expect(fixture.componentInstance.select.value).toBe('a');
    });

    it('should reset the control value', () => {
      fixture.componentInstance.control.setValue('a');
      fixture.detectChanges();

      options[0].click();
      fixture.detectChanges();
      expect(fixture.componentInstance.control.value).toBeUndefined();
    });

    it('should reflect the value in the form control', () => {
      options[1].click();
      fixture.detectChanges();
      expect(fixture.componentInstance.select.value).toBe('a');
      expect(fixture.componentInstance.control.value).toBe('a');
    });

    it('should deselect the reset option when a value is assigned through the form control', () => {
      expect(options[0].classList).toContain('mat-mdc-option-active');

      options[0].click();
      fixture.detectChanges();

      fixture.componentInstance.control.setValue('c');
      fixture.detectChanges();
      trigger.click();
      fixture.detectChanges();

      expect(options[0].classList).not.toContain('mat-mdc-option-active');
      expect(options[3].classList).toContain('mat-mdc-option-active');
    });
  });

  describe('without Angular forms', () => {
    it('should set the value when options are clicked', () => {
      const fixture = TestBed.createComponent(BasicSelectWithoutForms);

      fixture.detectChanges();
      expect(fixture.componentInstance.selectedFood).toBeFalsy();

      const trigger = fixture.debugElement.query(By.css('.mat-mdc-select-trigger'))!.nativeElement;

      trigger.click();
      fixture.detectChanges();

      (getOverlayHost(fixture)?.querySelector('mat-option') as HTMLElement).click();
      fixture.detectChanges();

      expect(fixture.componentInstance.selectedFood).toBe('steak-0');
      expect(fixture.componentInstance.select.value).toBe('steak-0');
      expect(trigger.textContent).toContain('Steak');

      trigger.click();
      fixture.detectChanges();

      (getOverlayHost(fixture)!.querySelectorAll('mat-option')[2] as HTMLElement).click();
      fixture.detectChanges();

      expect(fixture.componentInstance.selectedFood).toBe('sandwich-2');
      expect(fixture.componentInstance.select.value).toBe('sandwich-2');
      expect(trigger.textContent).toContain('Sandwich');
    });

    it('should mark options as selected when the value is set', () => {
      const fixture = TestBed.createComponent(BasicSelectWithoutForms);

      fixture.detectChanges();
      fixture.componentInstance.selectedFood = 'sandwich-2';
      fixture.changeDetectorRef.markForCheck();
      fixture.detectChanges();

      const trigger = fixture.debugElement.query(By.css('.mat-mdc-select-trigger'))!.nativeElement;
      expect(trigger.textContent).toContain('Sandwich');

      trigger.click();
      fixture.detectChanges();

      const option = getOverlayHost(fixture)!.querySelectorAll('mat-option')[2];

      expect(option.classList).toContain('mdc-list-item--selected');
      expect(fixture.componentInstance.select.value).toBe('sandwich-2');
    });

    it('should reset the label when a null value is set', () => {
      const fixture = TestBed.createComponent(BasicSelectWithoutForms);

      fixture.detectChanges();
      expect(fixture.componentInstance.selectedFood).toBeFalsy();

      const trigger = fixture.debugElement.query(By.css('.mat-mdc-select-trigger'))!.nativeElement;

      trigger.click();
      fixture.detectChanges();

      (getOverlayHost(fixture)?.querySelector('mat-option') as HTMLElement).click();
      fixture.detectChanges();

      expect(fixture.componentInstance.selectedFood).toBe('steak-0');
      expect(fixture.componentInstance.select.value).toBe('steak-0');
      expect(trigger.textContent).toContain('Steak');

      fixture.componentInstance.selectedFood = null;
      fixture.changeDetectorRef.markForCheck();
      fixture.detectChanges();

      expect(fixture.componentInstance.select.value).toBeNull();
      expect(trigger.textContent).not.toContain('Steak');
    });

    it('should reflect the preselected value', async () => {
      const fixture = TestBed.createComponent(BasicSelectWithoutFormsPreselected);

      fixture.detectChanges();
      await fixture.whenRenderingDone();

      const trigger = fixture.debugElement.query(By.css('.mat-mdc-select-trigger'))!.nativeElement;
      fixture.detectChanges();
      expect(trigger.textContent).toContain('Pizza');

      trigger.click();
      fixture.detectChanges();
      await fixture.whenRenderingDone();

      const option = getOverlayHost(fixture)!.querySelectorAll('mat-option')[1];

      expect(option.classList).toContain('mdc-list-item--selected');
      expect(fixture.componentInstance.select.value).toBe('pizza-1');
    });

    it('should be able to select multiple values without forms', () => {
      const fixture = TestBed.createComponent(BasicSelectWithoutFormsMultiple);

      fixture.detectChanges();
      expect(fixture.componentInstance.selectedFoods).toBeFalsy();

      const trigger = fixture.debugElement.query(By.css('.mat-mdc-select-trigger'))!.nativeElement;

      trigger.click();
      fixture.detectChanges();

      const options = getOverlayHost(fixture)!.querySelectorAll(
        'mat-option',
      ) as NodeListOf<HTMLElement>;

      options[0].click();
      fixture.detectChanges();

      expect(fixture.componentInstance.selectedFoods).toEqual(['steak-0']);
      expect(fixture.componentInstance.select.value).toEqual(['steak-0']);
      expect(trigger.textContent).toContain('Steak');

      options[2].click();
      fixture.detectChanges();

      expect(fixture.componentInstance.selectedFoods).toEqual(['steak-0', 'sandwich-2']);
      expect(fixture.componentInstance.select.value).toEqual(['steak-0', 'sandwich-2']);
      expect(trigger.textContent).toContain('Steak, Sandwich');

      options[1].click();
      fixture.detectChanges();

      expect(fixture.componentInstance.selectedFoods).toEqual(['steak-0', 'pizza-1', 'sandwich-2']);
      expect(fixture.componentInstance.select.value).toEqual(['steak-0', 'pizza-1', 'sandwich-2']);
      expect(trigger.textContent).toContain('Steak, Pizza, Sandwich');
    });

    it('should restore focus to the host element', () => {
      const fixture = TestBed.createComponent(BasicSelectWithoutForms);

      fixture.detectChanges();
      fixture.debugElement.query(By.css('.mat-mdc-select-trigger'))!.nativeElement.click();
      fixture.detectChanges();

      (getOverlayHost(fixture)?.querySelector('mat-option') as HTMLElement).click();
      fixture.detectChanges();

      const select = fixture.debugElement.nativeElement.querySelector('mat-select');

      expect(document.activeElement).withContext('Expected trigger to be focused.').toBe(select);
    });

    it('should not restore focus to the host element when clicking outside', () => {
      const fixture = TestBed.createComponent(BasicSelectWithoutForms);
      const select = fixture.debugElement.nativeElement.querySelector('mat-select');

      fixture.detectChanges();
      select.focus(); // Focus manually since the programmatic click might not do it.
      fixture.debugElement.query(By.css('.mat-mdc-select-trigger'))!.nativeElement.click();
      fixture.detectChanges();

      expect(document.activeElement).withContext('Expected trigger to be focused.').toBe(select);

      select.blur(); // Blur manually since the programmatic click might not do it.
      getBackdrop(fixture)!.click();
      fixture.detectChanges();

      expect(document.activeElement).not.toBe(select, 'Expected trigger not to be focused.');
    });

    it('should update the data binding before emitting the change event', () => {
      const fixture = TestBed.createComponent(BasicSelectWithoutForms);
      const instance = fixture.componentInstance;
      const spy = jasmine.createSpy('change spy');

      fixture.detectChanges();
      instance.select.selectionChange.subscribe(() => spy(instance.selectedFood));

      expect(instance.selectedFood).toBeFalsy();

      fixture.debugElement.query(By.css('.mat-mdc-select-trigger'))!.nativeElement.click();
      fixture.detectChanges();

      (getOverlayHost(fixture)?.querySelector('mat-option') as HTMLElement).click();
      fixture.detectChanges();

      expect(instance.selectedFood).toBe('steak-0');
      expect(spy).toHaveBeenCalledWith('steak-0');
    });

    it('should select the active option when tabbing away while open', () => {
      const fixture = TestBed.createComponent(BasicSelectWithoutForms);
      fixture.detectChanges();
      const select = fixture.nativeElement.querySelector('.mat-mdc-select');

      expect(fixture.componentInstance.selectedFood).toBeFalsy();

      const trigger = fixture.nativeElement.querySelector('.mat-mdc-select-trigger');

      trigger.click();
      fixture.detectChanges();

      dispatchKeyboardEvent(select, 'keydown', DOWN_ARROW);
      fixture.detectChanges();
      dispatchKeyboardEvent(select, 'keydown', DOWN_ARROW);
      fixture.detectChanges();

      dispatchKeyboardEvent(select, 'keydown', TAB);
      fixture.detectChanges();

      expect(fixture.componentInstance.selectedFood).toBe('sandwich-2');
      expect(fixture.componentInstance.select.value).toBe('sandwich-2');
      expect(trigger.textContent).toContain('Sandwich');
    });

    it('should not select the active option when tabbing away while close', () => {
      const fixture = TestBed.createComponent(BasicSelectWithoutForms);
      fixture.detectChanges();
      const select = fixture.nativeElement.querySelector('.mat-mdc-select');

      expect(fixture.componentInstance.selectedFood).toBeFalsy();

      const trigger = fixture.nativeElement.querySelector('.mat-mdc-select-trigger');

      trigger.click();
      fixture.detectChanges();

      dispatchKeyboardEvent(select, 'keydown', DOWN_ARROW);
      fixture.detectChanges();
      dispatchKeyboardEvent(select, 'keydown', DOWN_ARROW);
      fixture.detectChanges();
      dispatchKeyboardEvent(select, 'keydown', ESCAPE);
      fixture.detectChanges();

      dispatchKeyboardEvent(select, 'keydown', TAB);
      fixture.detectChanges();

      expect(fixture.componentInstance.selectedFood).toBeFalsy();
    });

    it('should not change the multiple value selection when tabbing away', () => {
      const fixture = TestBed.createComponent(BasicSelectWithoutFormsMultiple);
      fixture.detectChanges();

      expect(fixture.componentInstance.selectedFoods)
        .withContext('Expected no value on init.')
        .toBeFalsy();

      const select = fixture.nativeElement.querySelector('.mat-mdc-select');
      const trigger = fixture.nativeElement.querySelector('.mat-mdc-select-trigger');
      trigger.click();
      fixture.detectChanges();

      dispatchKeyboardEvent(select, 'keydown', DOWN_ARROW);
      fixture.detectChanges();
      dispatchKeyboardEvent(select, 'keydown', DOWN_ARROW);
      fixture.detectChanges();

      dispatchKeyboardEvent(select, 'keydown', TAB);
      fixture.detectChanges();

      expect(fixture.componentInstance.selectedFoods)
        .withContext('Expected no value after tabbing away.')
        .toBeFalsy();
    });

    it('should emit once when a reset value is selected', () => {
      const fixture = TestBed.createComponent(BasicSelectWithoutForms);
      const instance = fixture.componentInstance;
      const spy = jasmine.createSpy('change spy');

      instance.selectedFood = 'sandwich-2';
      instance.foods[0].value = null;
      fixture.detectChanges();

      const subscription = instance.select.selectionChange.subscribe(spy);

      fixture.debugElement.query(By.css('.mat-mdc-select-trigger')).nativeElement.click();
      fixture.detectChanges();

      (getOverlayHost(fixture)?.querySelector('mat-option') as HTMLElement).click();
      fixture.detectChanges();

      expect(spy).toHaveBeenCalledTimes(1);

      subscription.unsubscribe();
    });

    it('should not emit the change event multiple times when a reset option is selected twice in a row', () => {
      const fixture = TestBed.createComponent(BasicSelectWithoutForms);
      const instance = fixture.componentInstance;
      const spy = jasmine.createSpy('change spy');

      instance.foods[0].value = null;
      fixture.detectChanges();

      const subscription = instance.select.selectionChange.subscribe(spy);

      fixture.debugElement.query(By.css('.mat-mdc-select-trigger')).nativeElement.click();
      fixture.detectChanges();

      (getOverlayHost(fixture)?.querySelector('mat-option') as HTMLElement).click();
      fixture.detectChanges();

      expect(spy).not.toHaveBeenCalled();

      fixture.debugElement.query(By.css('.mat-mdc-select-trigger')).nativeElement.click();
      fixture.detectChanges();

      (getOverlayHost(fixture)?.querySelector('mat-option') as HTMLElement).click();
      fixture.detectChanges();

      expect(spy).not.toHaveBeenCalled();

      subscription.unsubscribe();
    });
  });

  describe('with option centering disabled', () => {
    let fixture: ComponentFixture<SelectWithoutOptionCentering>;
    let trigger: HTMLElement;

    beforeEach(async () => {
      fixture = TestBed.createComponent(SelectWithoutOptionCentering);
      fixture.detectChanges();
      trigger = fixture.debugElement.query(By.css('.mat-mdc-select-trigger'))!.nativeElement;
    });

    it('should not align the active option with the trigger if centering is disabled', async () => {
      trigger.click();
      fixture.changeDetectorRef.markForCheck();
      fixture.detectChanges();

      const scrollContainer = document.querySelector('.cdk-overlay-pane .mat-mdc-select-panel')!;

      // The panel should be scrolled to 0 because centering the option disabled.
      expect(scrollContainer.scrollTop)
        .withContext(`Expected panel not to be scrolled.`)
        .toEqual(0);
      // The trigger should contain 'Pizza' because it was preselected
      expect(trigger.textContent).toContain('Pizza');
      // The selected index should be 1 because it was preselected
      expect(fixture.componentInstance.options.toArray()[1].selected).toBe(true);
    });
  });

  describe('positioning', () => {
    let fixture: ComponentFixture<BasicSelect>;
    let trigger: HTMLElement;
    let formField: HTMLElement;
    let formFieldWrapper: HTMLElement;

    beforeEach(() => {
      fixture = TestBed.createComponent(BasicSelect);
      fixture.detectChanges();
      formField = fixture.nativeElement.querySelector('.mat-mdc-form-field');
      formFieldWrapper = formField.querySelector('.mat-mdc-text-field-wrapper') as HTMLElement;
      trigger = formFieldWrapper.querySelector('.mat-mdc-select-trigger') as HTMLElement;
    });

    it('should position the panel below the form field by default', () => {
      formField.style.position = 'fixed';
      formField.style.left = formField.style.top = '10%';
      trigger.click();
      fixture.detectChanges();

      const panel = getOverlayHost(fixture)!.querySelector('.cdk-overlay-pane')!;
      const paneRect = panel.getBoundingClientRect();
      const formFieldWrapperRect = formFieldWrapper.getBoundingClientRect();

      expect(panel.classList).not.toContain('mat-mdc-select-panel-above');
      expect(Math.floor(paneRect.width)).toBe(Math.floor(formFieldWrapperRect.width));
      expect(Math.floor(paneRect.left)).toBe(Math.floor(formFieldWrapperRect.left));
      expect(Math.floor(paneRect.top)).toBe(Math.floor(formFieldWrapperRect.bottom));
    });

    it('should position the panel above the form field if there is no space below', () => {
      formField.style.position = 'fixed';
      formField.style.left = '10%';
      formField.style.bottom = '0';
      trigger.click();
      fixture.detectChanges();

      const panel = getOverlayHost(fixture)!.querySelector('.cdk-overlay-pane')!;
      const paneRect = panel.getBoundingClientRect();
      const formFieldWrapperRect = formFieldWrapper.getBoundingClientRect();

      expect(panel.classList).toContain('mat-mdc-select-panel-above');
      expect(Math.floor(paneRect.width)).toBe(Math.floor(formFieldWrapperRect.width));
      expect(Math.floor(paneRect.left)).toBe(Math.floor(formFieldWrapperRect.left));
      expect(Math.floor(paneRect.bottom)).toBe(Math.floor(formFieldWrapperRect.top));
    });
  });

  describe('with multiple selection', () => {
    let testInstance: MultiSelect;
    let trigger: HTMLElement;

    it('should be able to select multiple values with multiple selection enabled', () => {
      const fixture = createComponent();

      trigger.click();
      fixture.detectChanges();

      const options = getOverlayHost(fixture)!.querySelectorAll(
        'mat-option',
      ) as NodeListOf<HTMLElement>;

      options[0].click();
      options[2].click();
      options[5].click();
      fixture.detectChanges();

      expect(testInstance.control.value).toEqual(['steak-0', 'tacos-2', 'eggs-5']);
    });

    it('should be able to toggle an option on and off', () => {
      const fixture = createComponent();

      trigger.click();
      fixture.detectChanges();

      const option = getOverlayHost(fixture)?.querySelector('mat-option') as HTMLElement;

      option.click();
      fixture.detectChanges();

      expect(testInstance.control.value).toEqual(['steak-0']);

      option.click();
      fixture.detectChanges();

      expect(testInstance.control.value).toEqual([]);
    });

    it('should update the label', () => {
      const fixture = createComponent();

      trigger.click();
      fixture.detectChanges();

      const options = getOverlayHost(fixture)!.querySelectorAll(
        'mat-option',
      ) as NodeListOf<HTMLElement>;

      options[0].click();
      options[2].click();
      options[5].click();
      fixture.detectChanges();

      expect(trigger.textContent).toContain('Steak, Tacos, Eggs');

      options[2].click();
      fixture.detectChanges();

      expect(trigger.textContent).toContain('Steak, Eggs');
    });

    it('should be able to set the selected value by taking an array', () => {
      const fixture = createComponent();

      trigger.click();
      testInstance.control.setValue(['steak-0', 'eggs-5']);
      fixture.detectChanges();

      const optionNodes = getOverlayHost(fixture)!.querySelectorAll(
        'mat-option',
      ) as NodeListOf<HTMLElement>;

      const optionInstances = testInstance.options.toArray();

      expect(optionNodes[0].classList).toContain('mdc-list-item--selected');
      expect(optionNodes[5].classList).toContain('mdc-list-item--selected');

      expect(optionInstances[0].selected).toBe(true);
      expect(optionInstances[5].selected).toBe(true);
    });

    it('should override the previously-selected value when setting an array', () => {
      const fixture = createComponent();

      trigger.click();
      fixture.detectChanges();

      const options = getOverlayHost(fixture)!.querySelectorAll(
        'mat-option',
      ) as NodeListOf<HTMLElement>;

      options[0].click();
      fixture.detectChanges();

      expect(options[0].classList).toContain('mdc-list-item--selected');

      testInstance.control.setValue(['eggs-5']);
      fixture.detectChanges();

      expect(options[0].classList).not.toContain('mdc-list-item--selected');
      expect(options[5].classList).toContain('mdc-list-item--selected');
    });

    it('should not close the panel when clicking on options', () => {
      const fixture = createComponent();

      trigger.click();
      fixture.detectChanges();

      expect(testInstance.select.panelOpen).toBe(true);

      const options = getOverlayHost(fixture)!.querySelectorAll(
        'mat-option',
      ) as NodeListOf<HTMLElement>;

      options[0].click();
      options[1].click();
      fixture.detectChanges();

      expect(testInstance.select.panelOpen).toBe(true);
    });

    it('should sort the selected options based on their order in the panel', () => {
      const fixture = createComponent();

      trigger.click();
      fixture.detectChanges();

      const options = getOverlayHost(fixture)!.querySelectorAll(
        'mat-option',
      ) as NodeListOf<HTMLElement>;

      options[2].click();
      options[0].click();
      options[1].click();
      fixture.detectChanges();

      expect(trigger.textContent).toContain('Steak, Pizza, Tacos');
      expect(fixture.componentInstance.control.value).toEqual(['steak-0', 'pizza-1', 'tacos-2']);
    });

    it('should sort the selected options in reverse in rtl', () => {
      const fixture = createComponent();

      dir.set('rtl');
      trigger.click();
      fixture.detectChanges();

      const options = getOverlayHost(fixture)!.querySelectorAll(
        'mat-option',
      ) as NodeListOf<HTMLElement>;

      options[2].click();
      options[0].click();
      options[1].click();
      fixture.detectChanges();

      expect(trigger.textContent).toContain('Tacos, Pizza, Steak');
      expect(fixture.componentInstance.control.value).toEqual(['steak-0', 'pizza-1', 'tacos-2']);
    });

    it('should be able to customize the value sorting logic', () => {
      const fixture = createComponent();

      fixture.componentInstance.sortComparator = (a, b, optionsArray) => {
        return optionsArray.indexOf(b) - optionsArray.indexOf(a);
      };
      fixture.changeDetectorRef.markForCheck();
      fixture.detectChanges();

      trigger.click();
      fixture.detectChanges();

      const options = getOverlayHost(fixture)!.querySelectorAll(
        'mat-option',
      ) as NodeListOf<HTMLElement>;

      for (let i = 0; i < 3; i++) {
        options[i].click();
      }
      fixture.detectChanges();

      // Expect the items to be in reverse order.
      expect(trigger.textContent).toContain('Tacos, Pizza, Steak');
      expect(fixture.componentInstance.control.value).toEqual(['tacos-2', 'pizza-1', 'steak-0']);
    });

    it('should sort the values that get set via the model based on the panel order', () => {
      const fixture = createComponent();

      trigger.click();
      fixture.detectChanges();

      testInstance.control.setValue(['tacos-2', 'steak-0', 'pizza-1']);
      fixture.detectChanges();

      expect(trigger.textContent).toContain('Steak, Pizza, Tacos');
    });

    it('should reverse sort the values, that get set via the model in rtl', () => {
      const fixture = createComponent();

      dir.set('rtl');
      trigger.click();
      fixture.detectChanges();

      testInstance.control.setValue(['tacos-2', 'steak-0', 'pizza-1']);
      fixture.detectChanges();

      expect(trigger.textContent).toContain('Tacos, Pizza, Steak');
    });

    it('should throw an exception when trying to set a non-array value', () => {
      createComponent();

      expect(() => {
        testInstance.control.setValue('not-an-array' as any);
      }).toThrowError(wrappedErrorMessage(getMatSelectNonArrayValueError()));
    });

    it('should throw an exception when trying to change multiple mode after init', () => {
      createComponent();

      expect(() => {
        testInstance.select.multiple = false;
      }).toThrowError(wrappedErrorMessage(getMatSelectDynamicMultipleError()));
    });

    it('should pass the `multiple` value to all of the option instances', () => {
      const fixture = createComponent();

      trigger.click();
      fixture.detectChanges();

      expect(testInstance.options.toArray().every(option => !!option.multiple))
        .withContext('Expected `multiple` to have been added to initial set of options.')
        .toBe(true);

      testInstance.foods.push({value: 'cake-8', viewValue: 'Cake'});
      fixture.changeDetectorRef.markForCheck();
      fixture.detectChanges();

      expect(testInstance.options.toArray().every(option => !!option.multiple))
        .withContext('Expected `multiple` to have been set on dynamically-added option.')
        .toBe(true);
    });

    it('should update the active item index on click', () => {
      const fixture = createComponent();

      trigger.click();
      fixture.detectChanges();

      expect(fixture.componentInstance.select._keyManager.activeItemIndex).toBe(0);

      const options = getOverlayHost(fixture)!.querySelectorAll(
        'mat-option',
      ) as NodeListOf<HTMLElement>;

      options[2].click();
      fixture.detectChanges();

      expect(fixture.componentInstance.select._keyManager.activeItemIndex).toBe(2);
    });

    it('should be to select an option with a `null` value', () => {
      const fixture = createComponent();

      fixture.componentInstance.foods = [
        {value: null, viewValue: 'Steak'},
        {value: 'pizza-1', viewValue: 'Pizza'},
        {value: null, viewValue: 'Tacos'},
      ];
      fixture.changeDetectorRef.markForCheck();

      fixture.detectChanges();
      trigger.click();
      fixture.detectChanges();

      const options = getOverlayHost(fixture)!.querySelectorAll(
        'mat-option',
      ) as NodeListOf<HTMLElement>;

      options[0].click();
      options[1].click();
      options[2].click();
      fixture.detectChanges();

      expect(testInstance.control.value).toEqual([null!, 'pizza-1', null!]);
    });

    it('should select all options when pressing ctrl + a', () => {
      const fixture = createComponent();
      const selectElement = fixture.nativeElement.querySelector('mat-select');
      const options = fixture.componentInstance.options.toArray();

      expect(testInstance.control.value).toBeFalsy();
      expect(options.every(option => option.selected)).toBe(false);

      fixture.componentInstance.select.open();
      fixture.detectChanges();

      const event = createKeyboardEvent('keydown', A, undefined, {control: true});
      dispatchEvent(selectElement, event);
      fixture.detectChanges();

      expect(options.every(option => option.selected)).toBe(true);
      expect(testInstance.control.value).toEqual([
        'steak-0',
        'pizza-1',
        'tacos-2',
        'sandwich-3',
        'chips-4',
        'eggs-5',
        'pasta-6',
        'sushi-7',
      ]);
    });

    it('should skip disabled options when using ctrl + a', () => {
      const fixture = createComponent();
      const selectElement = fixture.nativeElement.querySelector('mat-select');
      const options = fixture.componentInstance.options.toArray();

      for (let i = 0; i < 3; i++) {
        options[i].disabled = true;
      }

      expect(testInstance.control.value).toBeFalsy();

      fixture.componentInstance.select.open();
      fixture.detectChanges();

      const event = createKeyboardEvent('keydown', A, undefined, {control: true});
      dispatchEvent(selectElement, event);
      fixture.detectChanges();

      expect(testInstance.control.value).toEqual([
        'sandwich-3',
        'chips-4',
        'eggs-5',
        'pasta-6',
        'sushi-7',
      ]);
    });

    it('should select all options when pressing ctrl + a when some options are selected', () => {
      const fixture = createComponent();
      const selectElement = fixture.nativeElement.querySelector('mat-select');
      const options = fixture.componentInstance.options.toArray();

      options[0].select();
      fixture.detectChanges();

      expect(testInstance.control.value).toEqual(['steak-0']);
      expect(options.some(option => option.selected)).toBe(true);

      fixture.componentInstance.select.open();
      fixture.detectChanges();

      const event = createKeyboardEvent('keydown', A, undefined, {control: true});
      dispatchEvent(selectElement, event);
      fixture.detectChanges();

      expect(options.every(option => option.selected)).toBe(true);
      expect(testInstance.control.value).toEqual([
        'steak-0',
        'pizza-1',
        'tacos-2',
        'sandwich-3',
        'chips-4',
        'eggs-5',
        'pasta-6',
        'sushi-7',
      ]);
    });

    it('should deselect all options with ctrl + a if all options are selected', () => {
      const fixture = createComponent();
      const selectElement = fixture.nativeElement.querySelector('mat-select');
      const options = fixture.componentInstance.options.toArray();

      options.forEach(option => option.select());
      fixture.detectChanges();

      expect(testInstance.control.value).toEqual([
        'steak-0',
        'pizza-1',
        'tacos-2',
        'sandwich-3',
        'chips-4',
        'eggs-5',
        'pasta-6',
        'sushi-7',
      ]);
      expect(options.every(option => option.selected)).toBe(true);

      fixture.componentInstance.select.open();
      fixture.detectChanges();

      const event = createKeyboardEvent('keydown', A, undefined, {control: true});
      dispatchEvent(selectElement, event);
      fixture.detectChanges();

      expect(options.some(option => option.selected)).toBe(false);
      expect(testInstance.control.value).toEqual([]);
    });

    it('should not throw when selecting a large amount of options', () => {
      const lotsOfOptionsFixture = TestBed.createComponent(MultiSelectWithLotsOfOptions);

      expect(() => {
        lotsOfOptionsFixture.componentInstance.checkAll();
        lotsOfOptionsFixture.detectChanges();
      }).not.toThrow();
    });

    it('should be able to programmatically set an array with duplicate values', () => {
      const fixture = createComponent();

      testInstance.foods = [
        {value: 'steak-0', viewValue: 'Steak'},
        {value: 'pizza-1', viewValue: 'Pizza'},
        {value: 'pizza-1', viewValue: 'Pizza'},
        {value: 'pizza-1', viewValue: 'Pizza'},
        {value: 'pizza-1', viewValue: 'Pizza'},
        {value: 'pizza-1', viewValue: 'Pizza'},
      ];
      fixture.changeDetectorRef.markForCheck();
      fixture.detectChanges();
      testInstance.control.setValue(['steak-0', 'pizza-1', 'pizza-1', 'pizza-1']);
      fixture.detectChanges();

      trigger.click();
      fixture.detectChanges();

      const optionNodes = Array.from<HTMLElement>(
        getOverlayHost(fixture)!.querySelectorAll('mat-option'),
      );
      const optionInstances = testInstance.options.toArray();

      expect(optionNodes.map(node => node.classList.contains('mdc-list-item--selected'))).toEqual([
        true,
        true,
        true,
        true,
        false,
        false,
      ]);

      expect(optionInstances.map(instance => instance.selected)).toEqual([
        true,
        true,
        true,
        true,
        false,
        false,
      ]);
    });

    it('should update the option selected state if the same array is mutated and passed back in', () => {
      const fixture = createComponent();
      const value: string[] = [];
      trigger.click();
      testInstance.control.setValue(value);
      fixture.detectChanges();

      const optionNodes = Array.from<HTMLElement>(
        getOverlayHost(fixture)!.querySelectorAll('mat-option'),
      );
      const optionInstances = testInstance.options.toArray();

      expect(
        optionNodes.some(option => {
          return option.classList.contains('mdc-list-item--selected');
        }),
      ).toBe(false);
      expect(optionInstances.some(option => option.selected)).toBe(false);

      value.push('eggs-5');
      testInstance.control.setValue(value);
      fixture.detectChanges();

      expect(optionNodes[5].classList).toContain('mdc-list-item--selected');
      expect(optionInstances[5].selected).toBe(true);
    });

    function createComponent() {
      const fixture = TestBed.createComponent(MultiSelect);
      testInstance = fixture.componentInstance;
      fixture.detectChanges();
      trigger = fixture.debugElement.query(By.css('.mat-mdc-select-trigger'))!.nativeElement;
      return fixture;
    }
  });

  it('should be able to provide default values through an injection token', () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        {
          provide: MAT_SELECT_CONFIG,
          useValue: {
            disableOptionCentering: true,
            typeaheadDebounceInterval: 1337,
            overlayPanelClass: 'test-panel-class',
            panelWidth: null,
          } as MatSelectConfig,
        },
      ],
    });
    const fixture = TestBed.createComponent(NgModelSelect);
    fixture.detectChanges();
    const select = fixture.componentInstance.select;

    select.open();
    fixture.detectChanges();

    fixture.componentInstance.select.value = fixture.componentInstance.foods[0].value;
    fixture.changeDetectorRef.markForCheck();
    select.open();
    fixture.detectChanges();

    expect(select.disableOptionCentering).toBe(true);
    expect(select.typeaheadDebounceInterval).toBe(1337);
    expect(document.querySelector('.cdk-overlay-pane')?.classList).toContain('test-panel-class');
    expect(select.panelWidth).toBeNull();
  });

  it('should be able to hide checkmark icon through an injection token', () => {
    const matSelectConfig: MatSelectConfig = {hideSingleSelectionIndicator: true};
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        {
          provide: MAT_SELECT_CONFIG,
          useValue: matSelectConfig,
        },
      ],
    });
    const fixture = TestBed.createComponent(NgModelSelect);
    fixture.detectChanges();
    const select = fixture.componentInstance.select;

    fixture.componentInstance.select.value = fixture.componentInstance.foods[0].value;
    fixture.changeDetectorRef.markForCheck();
    select.open();
    fixture.detectChanges();

    // Select the first value to ensure selection state is displayed. That way this test ensures
    // that the selection state hides the checkmark icon, rather than hiding the checkmark icon
    // because nothing is selected.
    expect(document.querySelector('mat-option[aria-selected="true"]'))
      .withContext('expecting selection state to be displayed')
      .not.toBeNull();

    const pseudoCheckboxes = document.querySelectorAll('.mat-pseudo-checkbox');

    expect(pseudoCheckboxes.length)
      .withContext('expecting not to display a pseudo-checkbox')
      .toBe(0);
  });

  it('should not not throw if the select is inside an ng-container with ngIf', () => {
    const fixture = TestBed.createComponent(SelectInNgContainer);
    expect(() => fixture.detectChanges()).not.toThrow();
  });

  describe('page up/down with disabled options', () => {
    let fixture: ComponentFixture<BasicSelectWithFirstAndLastOptionDisabled>;
    let host: HTMLElement;

    beforeEach(() => {
      fixture = TestBed.createComponent(BasicSelectWithFirstAndLastOptionDisabled);

      fixture.detectChanges();
      fixture.componentInstance.select.open();
      fixture.detectChanges();
      fixture.detectChanges();

      host = fixture.debugElement.query(By.css('mat-select'))!.nativeElement;
    });

    it('should be able to scroll to disabled option when pressing PAGE_UP', () => {
      expect(fixture.componentInstance.select._keyManager.activeItemIndex).toBe(1);

      dispatchKeyboardEvent(host, 'keydown', PAGE_UP);
      fixture.detectChanges();

      expect(fixture.componentInstance.select._keyManager.activeItemIndex).toBe(0);

      dispatchKeyboardEvent(host, 'keydown', PAGE_UP);
      fixture.detectChanges();

      expect(fixture.componentInstance.select._keyManager.activeItemIndex).toBe(0);
    });

    it('should be able to scroll to disabled option when pressing PAGE_DOWN', () => {
      dispatchKeyboardEvent(host, 'keydown', PAGE_DOWN);
      fixture.detectChanges();

      expect(fixture.componentInstance.select._keyManager.activeItemIndex).toBe(7);

      dispatchKeyboardEvent(host, 'keydown', PAGE_DOWN);
      fixture.detectChanges();

      expect(fixture.componentInstance.select._keyManager.activeItemIndex).toBe(7);
    });
  });
});

@Component({
  template: `
    <div [style.height.px]="heightAbove"></div>
    <mat-form-field>
      @if (hasLabel) {
        <mat-label>Select a food</mat-label>
      }
      <mat-select placeholder="Food" [formControl]="control" [required]="isRequired"
        [tabIndex]="tabIndexOverride" [aria-describedby]="ariaDescribedBy"
        [aria-label]="ariaLabel" [aria-labelledby]="ariaLabelledby"
        [panelClass]="panelClass" [disableRipple]="disableRipple"
        [typeaheadDebounceInterval]="typeaheadDebounceInterval"
        [panelWidth]="panelWidth">
        @for (food of foods; track food) {
          <mat-option [value]="food.value" [disabled]="food.disabled">
            {{ capitalize ? food.viewValue.toUpperCase() : food.viewValue }}
          </mat-option>
        }
      </mat-select>
      @if (hint) {
        <mat-hint>{{ hint }}</mat-hint>
      }
    </mat-form-field>
    <div [style.height.px]="heightBelow"></div>
  `,
  imports: [MatSelect, MatOption, MatFormFieldModule, ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.Eager,
})
class BasicSelect {
  foods: any[] = [
    {value: 'steak-0', viewValue: 'Steak'},
    {value: 'pizza-1', viewValue: 'Pizza'},
    {value: 'tacos-2', viewValue: 'Tacos', disabled: true},
    {value: 'sandwich-3', viewValue: 'Sandwich'},
    {value: 'chips-4', viewValue: 'Chips'},
    {value: 'eggs-5', viewValue: 'Eggs'},
    {value: 'pasta-6', viewValue: 'Pasta'},
    {value: 'sushi-7', viewValue: 'Sushi'},
  ];
  control = new FormControl<string | null>(null);
  isRequired = false;
  heightAbove = 0;
  heightBelow = 0;
  hasLabel = true;
  hint!: string;
  tabIndexOverride!: number;
  ariaDescribedBy!: string;
  ariaLabel!: string;
  ariaLabelledby!: string;
  panelClass = ['custom-one', 'custom-two'];
  disableRipple = false;
  typeaheadDebounceInterval!: number;
  capitalize = false;
  panelWidth: string | null | number = 'auto';

  @ViewChild(MatSelect, {static: true}) select!: MatSelect;
  @ViewChildren(MatOption) options!: QueryList<MatOption>;
}

@Component({
  template: `
    <mat-form-field>
      <mat-select placeholder="Food" ngModel [disabled]="isDisabled">
        @for (food of foods; track food) {
          <mat-option [value]="food.value">{{ food.viewValue }}</mat-option>
        }
      </mat-select>
    </mat-form-field>
  `,
  imports: [MatSelect, MatOption, MatFormFieldModule, FormsModule],
  changeDetection: ChangeDetectionStrategy.Eager,
})
class NgModelSelect {
  foods: any[] = [
    {value: 'steak-0', viewValue: 'Steak'},
    {value: 'pizza-1', viewValue: 'Pizza'},
    {value: 'tacos-2', viewValue: 'Tacos'},
  ];
  isDisabled = false;

  @ViewChild(MatSelect) select!: MatSelect;
  @ViewChildren(MatOption) options!: QueryList<MatOption>;
}

@Component({
  template: `
    <mat-form-field>
      <mat-select placeholder="First">
        <mat-option value="one">one</mat-option>
        <mat-option value="two">two</mat-option>
      </mat-select>
    </mat-form-field>
    <mat-form-field>
      <mat-select placeholder="Second">
        <mat-option value="three">three</mat-option>
        <mat-option value="four">four</mat-option>
      </mat-select>
    </mat-form-field>
  `,
  imports: [MatSelect, MatOption, MatFormFieldModule],
  changeDetection: ChangeDetectionStrategy.Eager,
})
class ManySelects {}

@Component({
  template: `
    @if (isShowing) {
      <div>
        <mat-form-field>
          <mat-select placeholder="Food I want to eat right now" [formControl]="control">
            @for (food of foods; track food) {
              <mat-option [value]="food.value">{{ food.viewValue }}</mat-option>
            }
          </mat-select>
        </mat-form-field>
      </div>
    }
  `,
  imports: [MatSelect, MatOption, MatFormFieldModule, ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.Eager,
})
class NgIfSelect {
  isShowing = false;
  foods: any[] = [
    {value: 'steak-0', viewValue: 'Steak'},
    {value: 'pizza-1', viewValue: 'Pizza'},
    {value: 'tacos-2', viewValue: 'Tacos'},
  ];
  control = new FormControl('pizza-1');

  @ViewChild(MatSelect) select!: MatSelect;
}

@Component({
  template: `
    <mat-form-field>
      <mat-select (selectionChange)="changeListener($event)">
        @for (food of foods; track food) {
          <mat-option [value]="food">{{ food }}</mat-option>
        }
      </mat-select>
    </mat-form-field>
  `,
  imports: [MatSelect, MatOption, MatFormFieldModule],
  changeDetection: ChangeDetectionStrategy.Eager,
})
class SelectWithChangeEvent {
  foods: string[] = [
    'steak-0',
    'pizza-1',
    'tacos-2',
    'sandwich-3',
    'chips-4',
    'eggs-5',
    'pasta-6',
    'sushi-7',
  ];

  changeListener = jasmine.createSpy('MatSelect change listener');
}

@Component({
  template: `
    <mat-form-field>
      <mat-select placeholder="Food I want to eat right now" [formControl]="control">
        @for (food of foods; track food) {
          <mat-option [value]="food.value">{{ food.viewValue }}</mat-option>
        }
      </mat-select>
    </mat-form-field>
  `,
  imports: [MatSelect, MatOption, MatFormFieldModule, ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.Eager,
})
class SelectInitWithoutOptions {
  foods!: any[];
  control = new FormControl('pizza-1');

  @ViewChild(MatSelect) select!: MatSelect;
  @ViewChildren(MatOption) options!: QueryList<MatOption>;

  addOptions() {
    this.foods = [
      {value: 'steak-0', viewValue: 'Steak'},
      {value: 'pizza-1', viewValue: 'Pizza'},
      {value: 'tacos-2', viewValue: 'Tacos'},
    ];
  }
}

@Component({
  template: `<mat-form-field><mat-select /></mat-form-field>`,
  selector: 'custom-select-accessor',
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: CustomSelectAccessor,
      multi: true,
    },
  ],
  imports: [MatSelect, MatFormFieldModule],
  changeDetection: ChangeDetectionStrategy.Eager,
})
class CustomSelectAccessor implements ControlValueAccessor {
  @ViewChild(MatSelect) select!: MatSelect;

  writeValue: (value?: any) => void = () => {};
  registerOnChange: (changeFn?: (value: any) => void) => void = () => {};
  registerOnTouched: (touchedFn?: () => void) => void = () => {};
}

@Component({
  template: `<custom-select-accessor [formControl]="ctrl" />`,
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: CustomSelectAccessor,
      multi: true,
    },
  ],
  imports: [CustomSelectAccessor, ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.Eager,
})
class CompWithCustomSelect {
  ctrl = new FormControl('initial value');
  @ViewChild(CustomSelectAccessor, {static: true}) customAccessor!: CustomSelectAccessor;
}

@Component({
  template: '',
  selector: 'throws-error-on-init',
  changeDetection: ChangeDetectionStrategy.Eager,
})
class ThrowsErrorOnInit implements OnInit {
  ngOnInit() {
    throw Error('Oh no!');
  }
}

@Component({
  template: `
    <mat-form-field>
      <mat-select [(ngModel)]="value" />
    </mat-form-field>
    <throws-error-on-init />
  `,
  imports: [ThrowsErrorOnInit, MatSelect, MatFormFieldModule, FormsModule],
  changeDetection: ChangeDetectionStrategy.Eager,
})
class SelectWithErrorSibling {
  value!: string;
}

@Component({
  template: `
    <mat-form-field>
      <mat-select placeholder="Food" [formControl]="control">
        @for (food of foods; track food) {
          <mat-option [value]="food.value">{{ food.viewValue }}</mat-option>
        }
      </mat-select>
    </mat-form-field>
  `,
  imports: [MatSelect, MatOption, MatFormFieldModule, ReactiveFormsModule],
})
class BasicSelectOnPush {
  foods: any[] = [
    {value: 'steak-0', viewValue: 'Steak'},
    {value: 'pizza-1', viewValue: 'Pizza'},
    {value: 'tacos-2', viewValue: 'Tacos'},
  ];
  control = new FormControl('');
}

@Component({
  template: `
    <mat-form-field>
      <mat-select placeholder="Food" [formControl]="control">
        @for (food of foods; track food) {
          <mat-option [value]="food.value">{{ food.viewValue }}</mat-option>
        }
      </mat-select>
    </mat-form-field>
  `,
  imports: [MatSelect, MatOption, MatFormFieldModule, ReactiveFormsModule],
})
class BasicSelectOnPushPreselected {
  @ViewChild(MatSelect) select!: MatSelect;
  foods: any[] = [
    {value: 'steak-0', viewValue: 'Steak'},
    {value: 'pizza-1', viewValue: 'Pizza'},
    {value: 'tacos-2', viewValue: 'Tacos'},
  ];
  control = new FormControl('pizza-1');
}

@Component({
  template: `
    <mat-form-field [floatLabel]="floatLabel">
      <mat-label>Select a food</mat-label>
      <mat-select [placeholder]="placeholder" [formControl]="control">
        @for (food of foods; track food) {
          <mat-option [value]="food.value">{{ food.viewValue }}</mat-option>
        }
      </mat-select>
    </mat-form-field>
    `,
  imports: [MatSelect, MatOption, MatFormFieldModule, ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.Eager,
})
class FloatLabelSelect {
  floatLabel: FloatLabelType = 'auto';
  control = new FormControl('');
  placeholder = 'Food I want to eat right now';
  foods: any[] = [
    {value: 'steak-0', viewValue: 'Steak'},
    {value: 'pizza-1', viewValue: 'Pizza'},
    {value: 'tacos-2', viewValue: 'Tacos'},
  ];

  @ViewChild(MatSelect) select!: MatSelect;
}

@Component({
  template: `
    <mat-form-field>
      <mat-select multiple placeholder="Food" [formControl]="control"
        [sortComparator]="sortComparator">
        @for (food of foods; track food) {
          <mat-option [value]="food.value">{{ food.viewValue }}</mat-option>
        }
      </mat-select>
    </mat-form-field>
  `,
  imports: [MatSelect, MatOption, MatFormFieldModule, ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.Eager,
})
class MultiSelect {
  foods: any[] = [
    {value: 'steak-0', viewValue: 'Steak'},
    {value: 'pizza-1', viewValue: 'Pizza'},
    {value: 'tacos-2', viewValue: 'Tacos'},
    {value: 'sandwich-3', viewValue: 'Sandwich'},
    {value: 'chips-4', viewValue: 'Chips'},
    {value: 'eggs-5', viewValue: 'Eggs'},
    {value: 'pasta-6', viewValue: 'Pasta'},
    {value: 'sushi-7', viewValue: 'Sushi'},
  ];
  control = new FormControl<string[] | null>(null);

  @ViewChild(MatSelect) select!: MatSelect;
  @ViewChildren(MatOption) options!: QueryList<MatOption>;
  sortComparator!: (a: MatOption, b: MatOption, options: MatOption[]) => number;
}

@Component({
  template: `<mat-form-field><mat-select tabindex="5" /></mat-form-field>`,
  imports: [MatSelect, MatFormFieldModule],
  changeDetection: ChangeDetectionStrategy.Eager,
})
class SelectWithPlainTabindex {}

@Component({
  template: `
    <mat-form-field>
      <mat-select #select="matSelect" />
    </mat-form-field>
    @if (select.selected) {
      <div></div>
    }
  `,
  imports: [MatSelect, MatFormFieldModule],
  changeDetection: ChangeDetectionStrategy.Eager,
})
class SelectEarlyAccessSibling {}

@Component({
  template: `
    <mat-form-field>
      <mat-select [style.display]="isVisible ? 'block' : 'none'">
        <mat-option value="value">There are no other options</mat-option>
      </mat-select>
    </mat-form-field>
  `,
  imports: [MatSelect, MatOption, MatFormFieldModule],
  changeDetection: ChangeDetectionStrategy.Eager,
})
class BasicSelectInitiallyHidden {
  isVisible = false;
}

@Component({
  template: `
    <mat-form-field>
      <mat-select>
        <mat-option value="value">There are no other options</mat-option>
      </mat-select>
    </mat-form-field>
  `,
  imports: [MatSelect, MatOption, MatFormFieldModule],
  changeDetection: ChangeDetectionStrategy.Eager,
})
class BasicSelectNoPlaceholder {}

@Component({
  template: `
    <mat-form-field [color]="theme">
      <mat-select placeholder="Food">
        <mat-option value="steak-0">Steak</mat-option>
        <mat-option value="pizza-1">Pizza</mat-option>
      </mat-select>
    </mat-form-field>
  `,
  imports: [MatSelect, MatOption, MatFormFieldModule],
  changeDetection: ChangeDetectionStrategy.Eager,
})
class BasicSelectWithTheming {
  @ViewChild(MatSelect) select!: MatSelect;
  theme!: ThemePalette;
}

@Component({
  template: `
    <mat-form-field>
      <mat-label>Select a food</mat-label>
      <mat-select [formControl]="control" [canSelectNullableOptions]="canSelectNullableOptions">
        @for (food of foods; track food) {
          <mat-option [value]="food.value">{{ food.viewValue }}</mat-option>
        }
        <mat-option>None</mat-option>
      </mat-select>
    </mat-form-field>
  `,
  imports: [MatSelect, MatOption, MatFormFieldModule, ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.Eager,
})
class ResetValuesSelect {
  foods: any[] = [
    {value: 'steak-0', viewValue: 'Steak'},
    {value: 'pizza-1', viewValue: 'Pizza'},
    {value: 'tacos-2', viewValue: 'Tacos'},
    {value: false, viewValue: 'Falsy'},
    {viewValue: 'Undefined'},
    {value: null, viewValue: 'Null'},
  ];
  control = new FormControl('' as string | boolean | null | undefined);
  canSelectNullableOptions = false;

  @ViewChild(MatSelect) select!: MatSelect;
}

@Component({
  template: `
    <mat-form-field>
      <mat-select [formControl]="control">
        @for (food of foods; track food) {
          <mat-option [value]="food.value">{{ food.viewValue }}</mat-option>
        }
      </mat-select>
    </mat-form-field>
  `,
  imports: [MatSelect, MatOption, MatFormFieldModule, ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.Eager,
})
class FalsyValueSelect {
  foods: any[] = [
    {value: 0, viewValue: 'Steak'},
    {value: 1, viewValue: 'Pizza'},
  ];
  control = new FormControl<number | null>(null);
  @ViewChildren(MatOption) options!: QueryList<MatOption>;
}

@Component({
  template: `
    <mat-form-field>
      <mat-select placeholder="Pokemon" [formControl]="control">
        @for (group of pokemonTypes; track group) {
          <mat-optgroup [label]="group.name" [disabled]="group.disabled">
            @for (pokemon of group.pokemon; track pokemon) {
              <mat-option [value]="pokemon.value">{{ pokemon.viewValue }}</mat-option>
            }
          </mat-optgroup>
        }
        <mat-option value="mime-11">Mr. Mime</mat-option>
      </mat-select>
    </mat-form-field>
  `,
  imports: [MatSelect, MatOption, MatOptgroup, MatFormFieldModule, ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.Eager,
})
class SelectWithGroups {
  control = new FormControl('');
  pokemonTypes = [
    {
      name: 'Grass',
      pokemon: [
        {value: 'bulbasaur-0', viewValue: 'Bulbasaur'},
        {value: 'oddish-1', viewValue: 'Oddish'},
        {value: 'bellsprout-2', viewValue: 'Bellsprout'},
      ],
    },
    {
      name: 'Water',
      disabled: true,
      pokemon: [
        {value: 'squirtle-3', viewValue: 'Squirtle'},
        {value: 'psyduck-4', viewValue: 'Psyduck'},
        {value: 'horsea-5', viewValue: 'Horsea'},
      ],
    },
    {
      name: 'Fire',
      pokemon: [
        {value: 'charmander-6', viewValue: 'Charmander'},
        {value: 'vulpix-7', viewValue: 'Vulpix'},
        {value: 'flareon-8', viewValue: 'Flareon'},
      ],
    },
    {
      name: 'Psychic',
      pokemon: [
        {value: 'mew-9', viewValue: 'Mew'},
        {value: 'mewtwo-10', viewValue: 'Mewtwo'},
      ],
    },
  ];

  @ViewChild(MatSelect) select!: MatSelect;
  @ViewChildren(MatOption) options!: QueryList<MatOption>;
}

@Component({
  template: `
    <mat-form-field>
      <mat-select placeholder="Pokemon" [formControl]="control">
        @for (group of pokemonTypes; track group) {
          <mat-optgroup [label]="group.name">
            @for (pokemon of group.pokemon; track pokemon) {
              <mat-option [value]="pokemon.value">{{ pokemon.viewValue }}</mat-option>
            }
          </mat-optgroup>
        }
      </mat-select>
    </mat-form-field>
  `,
  imports: [MatSelect, MatOption, MatOptgroup, MatFormFieldModule, ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.Eager,
})
class SelectWithGroupsAndNgContainer {
  control = new FormControl('');
  pokemonTypes = [
    {
      name: 'Grass',
      pokemon: [{value: 'bulbasaur-0', viewValue: 'Bulbasaur'}],
    },
  ];
}

@Component({
  template: `
    <form>
      <mat-form-field>
        <mat-select [(ngModel)]="value" />
      </mat-form-field>
    </form>
  `,
  imports: [MatSelect, MatFormFieldModule, FormsModule],
  changeDetection: ChangeDetectionStrategy.Eager,
})
class InvalidSelectInForm {
  value: any;
}

@Component({
  template: `
    <form [formGroup]="formGroup">
      <mat-form-field>
        <mat-label>Food</mat-label>
        <mat-select formControlName="food">
          @for (option of options; track option) {
            <mat-option [value]="option.value">{{option.viewValue}}</mat-option>
          }
        </mat-select>

        <mat-error>This field is required</mat-error>
      </mat-form-field>
    </form>
  `,
  imports: [MatSelect, MatOption, MatFormFieldModule, ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.Eager,
})
class SelectInsideFormGroup {
  @ViewChild(FormGroupDirective) formGroupDirective!: FormGroupDirective;
  @ViewChild(MatSelect) select!: MatSelect;
  options = [
    {value: 'steak-0', viewValue: 'Steak'},
    {value: 'pizza-1', viewValue: 'Pizza'},
  ];
  formControl = new FormControl('', Validators.required);
  formGroup = new FormGroup({
    food: this.formControl,
  });
}

@Component({
  template: `
    <mat-form-field>
      <mat-select placeholder="Food" [(value)]="selectedFood">
        @for (food of foods; track food) {
          <mat-option [value]="food.value">{{ food.viewValue }}</mat-option>
        }
      </mat-select>
    </mat-form-field>
  `,
  imports: [MatSelect, MatOption, MatFormFieldModule],
  changeDetection: ChangeDetectionStrategy.Eager,
})
class BasicSelectWithoutForms {
  selectedFood: string | null = null;
  foods: any[] = [
    {value: 'steak-0', viewValue: 'Steak'},
    {value: 'pizza-1', viewValue: 'Pizza'},
    {value: 'sandwich-2', viewValue: 'Sandwich'},
  ];

  @ViewChild(MatSelect) select!: MatSelect;
}

@Component({
  template: `
    <mat-form-field>
      <mat-select placeholder="Food" [(value)]="selectedFood">
        @for (food of foods; track food) {
          <mat-option [value]="food.value">{{ food.viewValue }}</mat-option>
        }
      </mat-select>
    </mat-form-field>
  `,
  imports: [MatSelect, MatOption, MatFormFieldModule],
  changeDetection: ChangeDetectionStrategy.Eager,
})
class BasicSelectWithoutFormsPreselected {
  selectedFood = 'pizza-1';
  foods: any[] = [
    {value: 'steak-0', viewValue: 'Steak'},
    {value: 'pizza-1', viewValue: 'Pizza'},
  ];

  @ViewChild(MatSelect) select!: MatSelect;
}

@Component({
  template: `
    <mat-form-field>
      <mat-select placeholder="Food" [(value)]="selectedFoods" multiple>
        @for (food of foods; track food) {
          <mat-option [value]="food.value">{{ food.viewValue }}</mat-option>
        }
      </mat-select>
    </mat-form-field>
  `,
  imports: [MatSelect, MatOption, MatFormFieldModule],
  changeDetection: ChangeDetectionStrategy.Eager,
})
class BasicSelectWithoutFormsMultiple {
  selectedFoods!: string[];
  foods: any[] = [
    {value: 'steak-0', viewValue: 'Steak'},
    {value: 'pizza-1', viewValue: 'Pizza'},
    {value: 'sandwich-2', viewValue: 'Sandwich'},
  ];

  @ViewChild(MatSelect) select!: MatSelect;
}

@Component({
  template: `
    <mat-form-field>
      <mat-select placeholder="Food" [formControl]="control" #select="matSelect">
        <mat-select-trigger>
          {{ getTriggerText(select) }}
        </mat-select-trigger>
        @for (food of foods; track food) {
          <mat-option [value]="food.value">{{ food.viewValue }}</mat-option>
        }
      </mat-select>
    </mat-form-field>
  `,
  imports: [MatSelect, MatSelectTrigger, MatOption, MatFormFieldModule, ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.Eager,
})
class SelectWithCustomTrigger {
  foods: any[] = [
    {value: 'steak-0', viewValue: 'Steak'},
    {value: 'pizza-1', viewValue: 'Pizza'},
  ];
  control = new FormControl('');

  getTriggerText(select: MatSelect) {
    return (select.selected as MatOption | undefined)?.viewValue.split('').reverse().join('');
  }
}

@Component({
  template: `
    <mat-form-field>
      <mat-select [ngModel]="selectedFood" (ngModelChange)="setFoodByCopy($event)"
                 [compareWith]="comparator!">
        @for (food of foods; track food) {
          <mat-option [value]="food">{{ food.viewValue }}</mat-option>
        }
      </mat-select>
    </mat-form-field>
  `,
  imports: [MatSelect, MatOption, MatFormFieldModule, FormsModule],
  changeDetection: ChangeDetectionStrategy.Eager,
})
class NgModelCompareWithSelect {
  foods: {value: string; viewValue: string}[] = [
    {value: 'steak-0', viewValue: 'Steak'},
    {value: 'pizza-1', viewValue: 'Pizza'},
    {value: 'tacos-2', viewValue: 'Tacos'},
  ];
  selectedFood: {value: string; viewValue: string} = {value: 'pizza-1', viewValue: 'Pizza'};
  comparator: ((f1: any, f2: any) => boolean) | null = this.compareByValue;

  @ViewChild(MatSelect) select!: MatSelect;
  @ViewChildren(MatOption) options!: QueryList<MatOption>;

  useCompareByValue() {
    this.comparator = this.compareByValue;
  }

  useCompareByReference() {
    this.comparator = this.compareByReference;
  }

  useNullComparator() {
    this.comparator = null;
  }

  compareByValue(f1: any, f2: any) {
    return f1 && f2 && f1.value === f2.value;
  }

  compareByReference(f1: any, f2: any) {
    return f1 === f2;
  }

  setFoodByCopy(newValue: {value: string; viewValue: string}) {
    this.selectedFood = {...{}, ...newValue};
  }
}

@Component({
  template: `
    <mat-select placeholder="Food" [formControl]="control" [errorStateMatcher]="errorStateMatcher">
      @for (food of foods; track food) {
        <mat-option [value]="food.value">{{ food.viewValue }}</mat-option>
      }
    </mat-select>
  `,
  imports: [MatSelect, MatOption, MatFormFieldModule, ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.Eager,
})
class CustomErrorBehaviorSelect {
  @ViewChild(MatSelect) select!: MatSelect;
  control = new FormControl('');
  foods: any[] = [
    {value: 'steak-0', viewValue: 'Steak'},
    {value: 'pizza-1', viewValue: 'Pizza'},
  ];
  errorStateMatcher!: ErrorStateMatcher;
}

@Component({
  template: `
    <mat-form-field>
      <mat-select placeholder="Food" [(ngModel)]="selectedFoods">
        @for (food of foods; track food) {
          <mat-option [value]="food.value">{{ food.viewValue }}</mat-option>
        }
      </mat-select>
    </mat-form-field>
  `,
  imports: [MatSelect, MatOption, MatFormFieldModule, FormsModule],
  changeDetection: ChangeDetectionStrategy.Eager,
})
class SingleSelectWithPreselectedArrayValues {
  foods: any[] = [
    {value: ['steak-0', 'steak-1'], viewValue: 'Steak'},
    {value: ['pizza-1', 'pizza-2'], viewValue: 'Pizza'},
    {value: ['tacos-2', 'tacos-3'], viewValue: 'Tacos'},
  ];

  selectedFoods = this.foods[1].value;

  @ViewChild(MatSelect) select!: MatSelect;
  @ViewChildren(MatOption) options!: QueryList<MatOption>;
}

@Component({
  template: `
    <mat-form-field>
      <mat-select placeholder="Food" [formControl]="control" disableOptionCentering>
        @for (food of foods; track food) {
          <mat-option [value]="food.value">{{ food.viewValue }}</mat-option>
        }
      </mat-select>
    </mat-form-field>
  `,
  imports: [MatSelect, MatOption, MatFormFieldModule, ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.Eager,
})
class SelectWithoutOptionCentering {
  foods: any[] = [
    {value: 'steak-0', viewValue: 'Steak'},
    {value: 'pizza-1', viewValue: 'Pizza'},
    {value: 'tacos-2', viewValue: 'Tacos'},
    {value: 'sandwich-3', viewValue: 'Sandwich'},
    {value: 'chips-4', viewValue: 'Chips'},
    {value: 'eggs-5', viewValue: 'Eggs'},
    {value: 'pasta-6', viewValue: 'Pasta'},
    {value: 'sushi-7', viewValue: 'Sushi'},
  ];
  control = new FormControl('pizza-1');

  @ViewChild(MatSelect) select!: MatSelect;
  @ViewChildren(MatOption) options!: QueryList<MatOption>;
}

@Component({
  template: `
    <mat-form-field appearance="fill">
      <mat-label>Select something</mat-label>
      @if (showSelect) {
        <mat-select>
          <mat-option value="1">One</mat-option>
        </mat-select>
      }
    </mat-form-field>
  `,
  imports: [MatSelect, MatOption, MatFormFieldModule],
  changeDetection: ChangeDetectionStrategy.Eager,
})
class SelectWithNgIfAndLabel {
  showSelect = true;
}

@Component({
  template: `
    <mat-form-field>
      <mat-select multiple [ngModel]="value">
        @for (item of items; track item) {
          <mat-option [value]="item">{{item}}</mat-option>
        }
      </mat-select>
    </mat-form-field>
  `,
  imports: [MatSelect, MatOption, MatFormFieldModule, FormsModule],
  changeDetection: ChangeDetectionStrategy.Eager,
})
class MultiSelectWithLotsOfOptions {
  items = new Array(100).fill(0).map((_, i) => i);
  value: number[] = [];

  checkAll() {
    this.value = [...this.items];
  }

  uncheckAll() {
    this.value = [];
  }
}

@Component({
  template: `
    <mat-form-field>
      <mat-select [formControl]="control">
        <mat-option>Reset</mat-option>
        <mat-option value="a">A</mat-option>
        <mat-option value="b">B</mat-option>
        <mat-option value="c">C</mat-option>
      </mat-select>
    </mat-form-field>
  `,
  imports: [MatSelect, MatOption, MatFormFieldModule, ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.Eager,
})
class SelectWithResetOptionAndFormControl {
  @ViewChild(MatSelect) select!: MatSelect;
  @ViewChildren(MatOption) options!: QueryList<MatOption>;
  control = new FormControl('');
}

@Component({
  template: `
    <mat-form-field>
      @if (true) {
        <mat-select placeholder="Product Area">
          <mat-option value="a">A</mat-option>
          <mat-option value="b">B</mat-option>
          <mat-option value="c">C</mat-option>
        </mat-select>
      }
    </mat-form-field>
  `,
  imports: [MatSelect, MatOption, MatFormFieldModule],
  changeDetection: ChangeDetectionStrategy.Eager,
})
class SelectInNgContainer {}

@Component({
  template: `
    <form [formGroup]="form">
      <mat-form-field>
        <mat-select formControlName="control">
          <mat-option value="1">One</mat-option>
        </mat-select>
      </mat-form-field>
    </form>
  `,
  imports: [MatSelect, MatOption, MatFormFieldModule, ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.Eager,
})
class SelectInsideDynamicFormGroup {
  private _formBuilder = inject(FormBuilder);

  @ViewChild(MatSelect) select!: MatSelect;
  form!: FormGroup;

  private readonly _changeDetectorRef = inject(ChangeDetectorRef);

  constructor() {
    this.assignGroup(false);
  }

  assignGroup(isDisabled: boolean) {
    this.form = this._formBuilder.group({
      control: {value: '', disabled: isDisabled},
    });
    this._changeDetectorRef.markForCheck();
  }
}
@Component({
  template: `
    <div [style.height.px]="heightAbove"></div>
    <mat-form-field>
      @if (hasLabel) {
        <mat-label>Select a food</mat-label>
      }
      <mat-select placeholder="Food" [formControl]="control" [required]="isRequired"
        [tabIndex]="tabIndexOverride" [aria-describedby]="ariaDescribedBy"
        [aria-label]="ariaLabel" [aria-labelledby]="ariaLabelledby"
        [panelClass]="panelClass" [disableRipple]="disableRipple"
        [typeaheadDebounceInterval]="typeaheadDebounceInterval">
        @for (food of foods; track food) {
          <mat-option [value]="food.value" [disabled]="food.disabled">
            {{ food.viewValue }}
          </mat-option>
        }
      </mat-select>
      @if (hint) {
        <mat-hint>{{ hint }}</mat-hint>
      }
    </mat-form-field>
    <div [style.height.px]="heightBelow"></div>
  `,
  imports: [MatSelect, MatOption, MatFormFieldModule, ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.Eager,
})
class BasicSelectWithFirstAndLastOptionDisabled {
  foods: any[] = [
    {value: 'steak-0', viewValue: 'Steak', disabled: true},
    {value: 'pizza-1', viewValue: 'Pizza'},
    {value: 'tacos-2', viewValue: 'Tacos'},
    {value: 'sandwich-3', viewValue: 'Sandwich'},
    {value: 'chips-4', viewValue: 'Chips'},
    {value: 'eggs-5', viewValue: 'Eggs'},
    {value: 'pasta-6', viewValue: 'Pasta'},
    {value: 'sushi-7', viewValue: 'Sushi', disabled: true},
  ];
  control = new FormControl<string | null>(null);
  isRequired = false;
  heightAbove = 0;
  heightBelow = 0;
  hasLabel = true;
  hint!: string;
  tabIndexOverride!: number;
  ariaDescribedBy!: string;
  ariaLabel!: string;
  ariaLabelledby!: string;
  panelClass = ['custom-one', 'custom-two'];
  disableRipple = false;
  typeaheadDebounceInterval!: number;

  @ViewChild(MatSelect, {static: true}) select!: MatSelect;
  @ViewChildren(MatOption) options!: QueryList<MatOption>;
}
