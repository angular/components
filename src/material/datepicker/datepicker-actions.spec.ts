import {
  Component,
  ElementRef,
  Type,
  ViewChild,
  ChangeDetectionStrategy,
  signal,
} from '@angular/core';
import {ComponentFixture, TestBed} from '@angular/core/testing';
import {FormControl, FormGroup, ReactiveFormsModule} from '@angular/forms';
import {MATERIAL_ANIMATIONS, provideNativeDateAdapter} from '../core';
import {MatInputModule} from '../input';
import {MatDatepicker} from './datepicker';
import {MatDateRangePicker} from './date-range-picker';
import {MatDatepickerModule} from './datepicker-module';
import {MatButtonModule} from '../button';

describe('MatDatepickerActions', () => {
  function createComponent<T>(component: Type<T>): ComponentFixture<T> {
    TestBed.configureTestingModule({
      providers: [
        {provide: MATERIAL_ANIMATIONS, useValue: {animationsDisabled: true}},
        provideNativeDateAdapter(),
      ],
    });

    return TestBed.createComponent(component);
  }

  it('should render the actions inside calendar panel in popup mode', () => {
    const fixture = createComponent(DatepickerWithActions);
    fixture.detectChanges();
    fixture.componentInstance.datepicker.open();
    fixture.detectChanges();

    const actions = document.querySelector('.mat-datepicker-content .mat-datepicker-actions');
    expect(actions).toBeTruthy();
    expect(actions?.querySelector('.cancel')).toBeTruthy();
    expect(actions?.querySelector('.apply')).toBeTruthy();
  });

  it('should render the actions inside calendar panel in touch UI mode', () => {
    const fixture = createComponent(DatepickerWithActions);
    fixture.componentInstance.touchUi = true;
    fixture.changeDetectorRef.markForCheck();
    fixture.detectChanges();
    fixture.componentInstance.datepicker.open();
    fixture.detectChanges();

    const actions = document.querySelector('.mat-datepicker-content .mat-datepicker-actions');
    expect(actions).toBeTruthy();
    expect(actions?.querySelector('.cancel')).toBeTruthy();
    expect(actions?.querySelector('.apply')).toBeTruthy();
  });

  it('should not assign the value or close the datepicker when a value is selected', () => {
    const fixture = createComponent(DatepickerWithActions);
    fixture.detectChanges();
    const {control, datepicker, onDateChange, input} = fixture.componentInstance;
    datepicker.open();
    fixture.detectChanges();

    const content = document.querySelector('.mat-datepicker-content')!;
    const cells = content.querySelectorAll<HTMLElement>('.mat-calendar-body-cell');

    expect(datepicker.opened).toBe(true);
    expect(input.nativeElement.value).toBeFalsy();
    expect(control.value).toBeFalsy();
    expect(onDateChange).not.toHaveBeenCalled();
    expect(content.querySelector('.mat-calendar-body-selected')).toBeFalsy();

    cells[10].click();
    fixture.detectChanges();

    expect(datepicker.opened).toBe(true);
    expect(input.nativeElement.value).toBeFalsy();
    expect(control.value).toBeFalsy();
    expect(onDateChange).not.toHaveBeenCalled();
    expect(content.querySelector('.mat-calendar-body-selected')).toBeTruthy();
  });

  it('should close without changing the value when clicking on the cancel button', () => {
    const fixture = createComponent(DatepickerWithActions);
    fixture.detectChanges();
    const {control, datepicker, onDateChange, input} = fixture.componentInstance;
    datepicker.open();
    fixture.detectChanges();

    const content = document.querySelector('.mat-datepicker-content')!;
    const cells = content.querySelectorAll<HTMLElement>('.mat-calendar-body-cell');

    expect(datepicker.opened).toBe(true);
    expect(input.nativeElement.value).toBeFalsy();
    expect(control.value).toBeFalsy();
    expect(onDateChange).not.toHaveBeenCalled();
    expect(content.querySelector('.mat-calendar-body-selected')).toBeFalsy();

    cells[10].click();
    fixture.detectChanges();

    expect(datepicker.opened).toBe(true);
    expect(input.nativeElement.value).toBeFalsy();
    expect(control.value).toBeFalsy();
    expect(onDateChange).not.toHaveBeenCalled();
    expect(content.querySelector('.mat-calendar-body-selected')).toBeTruthy();

    (content.querySelector('.cancel') as HTMLElement).click();
    fixture.detectChanges();

    expect(datepicker.opened).toBe(false);
    expect(input.nativeElement.value).toBeFalsy();
    expect(control.value).toBeFalsy();
    expect(onDateChange).not.toHaveBeenCalled();
  });

  it('should close while keeping the previous control value when clicking on cancel', () => {
    const fixture = createComponent(DatepickerWithActions);
    fixture.detectChanges();
    const {control, datepicker, onDateChange} = fixture.componentInstance;
    const value = new Date(2021, 0, 20);
    control.setValue(value);
    fixture.detectChanges();
    datepicker.open();
    fixture.detectChanges();

    const content = document.querySelector('.mat-datepicker-content')!;
    const cells = content.querySelectorAll<HTMLElement>('.mat-calendar-body-cell');

    expect(datepicker.opened).toBe(true);
    expect(control.value).toBe(value);
    expect(onDateChange).not.toHaveBeenCalled();

    cells[10].click();
    fixture.detectChanges();

    expect(datepicker.opened).toBe(true);
    expect(control.value).toBe(value);
    expect(onDateChange).not.toHaveBeenCalled();

    (content.querySelector('.cancel') as HTMLElement).click();
    fixture.detectChanges();

    expect(datepicker.opened).toBe(false);
    expect(control.value).toBe(value);
    expect(onDateChange).not.toHaveBeenCalled();
  });

  it('should close and accept the value when clicking on the apply button', () => {
    const fixture = createComponent(DatepickerWithActions);
    fixture.detectChanges();
    const {control, datepicker, onDateChange, input} = fixture.componentInstance;
    datepicker.open();
    fixture.detectChanges();

    const content = document.querySelector('.mat-datepicker-content')!;
    const cells = content.querySelectorAll<HTMLElement>('.mat-calendar-body-cell');

    expect(datepicker.opened).toBe(true);
    expect(input.nativeElement.value).toBeFalsy();
    expect(control.value).toBeFalsy();
    expect(onDateChange).not.toHaveBeenCalled();
    expect(content.querySelector('.mat-calendar-body-selected')).toBeFalsy();

    cells[10].click();
    fixture.detectChanges();

    expect(datepicker.opened).toBe(true);
    expect(input.nativeElement.value).toBeFalsy();
    expect(control.value).toBeFalsy();
    expect(onDateChange).not.toHaveBeenCalled();
    expect(content.querySelector('.mat-calendar-body-selected')).toBeTruthy();

    (content.querySelector('.apply') as HTMLElement).click();
    fixture.detectChanges();

    expect(datepicker.opened).toBe(false);
    expect(input.nativeElement.value).toBeTruthy();
    expect(control.value).toBeTruthy();
    expect(onDateChange).toHaveBeenCalledTimes(1);
  });

  it('should update the selection while open if the value is changed from the outside', () => {
    const fixture = createComponent(DatepickerWithActions);
    fixture.detectChanges();
    const {control, datepicker} = fixture.componentInstance;
    datepicker.open();
    fixture.detectChanges();

    const content = document.querySelector('.mat-datepicker-content')!;
    const getSelected = () => content.querySelector('.mat-calendar-body-selected');
    expect(getSelected()).toBeFalsy();

    control.setValue(new Date(2021, 0, 20));
    fixture.detectChanges();
    expect(getSelected()?.textContent?.trim()).toBe('20');

    control.reset();
    fixture.detectChanges();
    expect(getSelected()).toBeFalsy();
  });

  it('should discard the pending selection if the value is changed from the outside', () => {
    const fixture = createComponent(DatepickerWithActions);
    fixture.detectChanges();
    const {control, datepicker} = fixture.componentInstance;
    datepicker.open();
    fixture.detectChanges();

    const content = document.querySelector('.mat-datepicker-content')!;
    content.querySelectorAll<HTMLElement>('.mat-calendar-body-cell')[10].click();
    fixture.detectChanges();
    expect(content.querySelector('.mat-calendar-body-selected')).toBeTruthy();

    control.reset();
    fixture.detectChanges();
    expect(content.querySelector('.mat-calendar-body-selected')).toBeFalsy();
  });

  it('should keep the externally-assigned value when cancelling', () => {
    const fixture = createComponent(DatepickerWithActions);
    fixture.detectChanges();
    const {control, datepicker} = fixture.componentInstance;
    datepicker.open();
    fixture.detectChanges();

    const content = document.querySelector('.mat-datepicker-content')!;
    content.querySelectorAll<HTMLElement>('.mat-calendar-body-cell')[10].click();
    fixture.detectChanges();

    const value = new Date(2021, 0, 20);
    control.setValue(value);
    fixture.detectChanges();

    (content.querySelector('.cancel') as HTMLElement).click();
    fixture.detectChanges();

    expect(datepicker.opened).toBe(false);
    expect(control.value).toBe(value);
  });

  it('should be able to apply a new selection after the value was changed from the outside', () => {
    const fixture = createComponent(DatepickerWithActions);
    fixture.detectChanges();
    const {control, datepicker, onDateChange} = fixture.componentInstance;
    datepicker.open();
    fixture.detectChanges();

    control.setValue(new Date(2021, 0, 20));
    fixture.detectChanges();

    const content = document.querySelector('.mat-datepicker-content')!;
    content.querySelectorAll<HTMLElement>('.mat-calendar-body-cell')[10].click();
    fixture.detectChanges();
    (content.querySelector('.apply') as HTMLElement).click();
    fixture.detectChanges();

    expect(datepicker.opened).toBe(false);
    expect(control.value).toEqual(new Date(2021, 0, 11));
    expect(onDateChange).toHaveBeenCalledTimes(1);
  });

  it('should not change the pending selection if the same value is assigned again on close', () => {
    const fixture = createComponent(DatepickerWithActions);
    fixture.detectChanges();
    const {control, datepicker} = fixture.componentInstance;
    control.setValue(new Date(2021, 0, 20));
    fixture.detectChanges();
    datepicker.open();
    fixture.detectChanges();

    let content = document.querySelector('.mat-datepicker-content')!;
    content.querySelectorAll<HTMLElement>('.mat-calendar-body-cell')[10].click();
    fixture.detectChanges();
    (content.querySelector('.cancel') as HTMLElement).click();
    fixture.detectChanges();

    datepicker.open();
    fixture.detectChanges();
    content = document.querySelector('.mat-datepicker-content')!;
    expect(content.querySelector('.mat-calendar-body-selected')?.textContent?.trim()).toBe('20');
  });

  it('should update the selection while open if the value is bound through a signal', () => {
    const fixture = createComponent(DatepickerWithActionsAndSignal);
    fixture.detectChanges();
    const {value, datepicker} = fixture.componentInstance;
    datepicker.open();
    fixture.detectChanges();

    const content = document.querySelector('.mat-datepicker-content')!;
    expect(content.querySelector('.mat-calendar-body-selected')).toBeFalsy();

    value.set(new Date(2021, 0, 20));
    fixture.detectChanges();
    expect(content.querySelector('.mat-calendar-body-selected')?.textContent?.trim()).toBe('20');

    value.set(null);
    fixture.detectChanges();
    expect(content.querySelector('.mat-calendar-body-selected')).toBeFalsy();
  });

  it('should update the selected range while open if the value is changed from the outside', () => {
    const fixture = createComponent(DateRangeWithActions);
    fixture.detectChanges();
    const {range, picker} = fixture.componentInstance;
    picker.open();
    fixture.detectChanges();

    const content = document.querySelector('.mat-datepicker-content')!;
    const getSelected = () =>
      Array.from(content.querySelectorAll('.mat-calendar-body-selected')).map(e =>
        e.textContent?.trim(),
      );
    expect(getSelected()).toEqual([]);

    range.setValue({start: new Date(2021, 0, 18), end: new Date(2021, 0, 22)});
    fixture.detectChanges();
    expect(getSelected()).toEqual(['18', '22']);

    range.reset();
    fixture.detectChanges();
    expect(getSelected()).toEqual([]);
  });

  it('should discard a pending range selection when the value is reset from the outside', () => {
    const fixture = createComponent(DateRangeWithActions);
    fixture.detectChanges();
    const {range, picker} = fixture.componentInstance;
    picker.open();
    fixture.detectChanges();

    const content = document.querySelector('.mat-datepicker-content')!;
    const cells = content.querySelectorAll<HTMLElement>('.mat-calendar-body-cell');
    cells[10].click();
    fixture.detectChanges();
    cells[14].click();
    fixture.detectChanges();
    expect(content.querySelectorAll('.mat-calendar-body-selected').length).toBe(2);

    range.reset();
    fixture.detectChanges();
    expect(content.querySelectorAll('.mat-calendar-body-selected').length).toBe(0);
  });

  it('should revert to the default behavior if the actions are removed', () => {
    const fixture = createComponent(DatepickerWithActions);
    fixture.detectChanges();
    const {control, datepicker, onDateChange} = fixture.componentInstance;
    datepicker.open();
    fixture.detectChanges();

    let content = document.querySelector('.mat-datepicker-content')!;
    let actions = content.querySelector('.mat-datepicker-actions')!;
    let cells = content.querySelectorAll<HTMLElement>('.mat-calendar-body-cell');

    expect(actions).toBeTruthy();
    expect(datepicker.opened).toBe(true);
    expect(control.value).toBeFalsy();
    expect(onDateChange).not.toHaveBeenCalled();

    cells[10].click();
    fixture.detectChanges();

    expect(datepicker.opened).toBe(true);
    expect(control.value).toBeFalsy();
    expect(onDateChange).not.toHaveBeenCalled();

    (actions.querySelector('.cancel') as HTMLElement).click();
    fixture.detectChanges();

    expect(datepicker.opened).toBe(false);
    expect(control.value).toBeFalsy();
    expect(onDateChange).not.toHaveBeenCalled();

    fixture.componentInstance.renderActions = false;
    fixture.changeDetectorRef.markForCheck();
    fixture.detectChanges();
    datepicker.open();
    fixture.detectChanges();
    content = document.querySelector('.mat-datepicker-content')!;
    actions = content.querySelector('.mat-datepicker-actions')!;
    cells = content.querySelectorAll<HTMLElement>('.mat-calendar-body-cell');

    expect(actions).toBeFalsy();
    expect(datepicker.opened).toBe(true);
    expect(control.value).toBeFalsy();
    expect(onDateChange).not.toHaveBeenCalled();

    cells[10].click();
    fixture.detectChanges();

    expect(datepicker.opened).toBe(false);
    expect(control.value).toBeTruthy();
    expect(onDateChange).toHaveBeenCalledTimes(1);
  });

  it('should be able to toggle the actions while the datepicker is open', () => {
    const fixture = createComponent(DatepickerWithActions);
    fixture.componentInstance.renderActions = false;
    fixture.changeDetectorRef.markForCheck();
    fixture.detectChanges();

    fixture.componentInstance.datepicker.open();
    fixture.detectChanges();

    const content = document.querySelector('.mat-datepicker-content')!;
    expect(content.querySelector('.mat-datepicker-actions')).toBeFalsy();

    fixture.componentInstance.renderActions = true;
    fixture.changeDetectorRef.markForCheck();
    fixture.detectChanges();
    expect(content.querySelector('.mat-datepicker-actions')).toBeTruthy();

    fixture.componentInstance.renderActions = false;
    fixture.changeDetectorRef.markForCheck();
    fixture.detectChanges();
    expect(content.querySelector('.mat-datepicker-actions')).toBeFalsy();
  });
});

@Component({
  template: `
    <mat-form-field>
      <mat-label>Pick a date</mat-label>
      <input
          #input
          matInput
          [matDatepicker]="picker"
          [formControl]="control"
          (dateChange)="onDateChange()">
      <mat-datepicker #picker [touchUi]="touchUi" [startAt]="startAt">
        @if (renderActions) {
          <mat-datepicker-actions>
            <button matButton class="cancel" matDatepickerCancel>Cancel</button>
            <button matButton="elevated" class="apply" matDatepickerApply>Apply</button>
          </mat-datepicker-actions>
        }
      </mat-datepicker>
    </mat-form-field>
  `,
  imports: [MatDatepickerModule, MatInputModule, MatButtonModule, ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.Eager,
})
class DatepickerWithActions {
  @ViewChild(MatDatepicker) datepicker!: MatDatepicker<Date>;
  @ViewChild('input', {read: ElementRef}) input!: ElementRef<HTMLInputElement>;
  control = new FormControl<Date | null>(null);
  onDateChange = jasmine.createSpy('dateChange spy');
  touchUi = false;
  startAt = new Date(2021, 0, 15);
  renderActions = true;
}

@Component({
  template: `
    <mat-form-field>
      <input matInput [matDatepicker]="picker" [value]="value()">
      <mat-datepicker #picker [startAt]="startAt">
        <mat-datepicker-actions>
          <button matButton class="cancel" matDatepickerCancel>Cancel</button>
          <button matButton="elevated" class="apply" matDatepickerApply>Apply</button>
        </mat-datepicker-actions>
      </mat-datepicker>
    </mat-form-field>
  `,
  imports: [MatDatepickerModule, MatInputModule, MatButtonModule],
  changeDetection: ChangeDetectionStrategy.Eager,
})
class DatepickerWithActionsAndSignal {
  @ViewChild(MatDatepicker) datepicker!: MatDatepicker<Date>;
  value = signal<Date | null>(null);
  startAt = new Date(2021, 0, 15);
}

@Component({
  template: `
    <mat-form-field>
      <mat-date-range-input [formGroup]="range" [rangePicker]="picker">
        <input matStartDate formControlName="start">
        <input matEndDate formControlName="end">
      </mat-date-range-input>
      <mat-date-range-picker #picker [startAt]="startAt">
        <mat-datepicker-actions>
          <button matButton class="cancel" matDatepickerCancel>Cancel</button>
          <button matButton="elevated" class="apply" matDatepickerApply>Apply</button>
        </mat-datepicker-actions>
      </mat-date-range-picker>
    </mat-form-field>
  `,
  imports: [MatDatepickerModule, MatInputModule, MatButtonModule, ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.Eager,
})
class DateRangeWithActions {
  @ViewChild(MatDateRangePicker) picker!: MatDateRangePicker<Date>;
  range = new FormGroup({
    start: new FormControl<Date | null>(null),
    end: new FormControl<Date | null>(null),
  });
  startAt = new Date(2021, 0, 15);
}
