import {ChangeDetectionStrategy, Component, inject} from '@angular/core';
import {
  ControlValueAccessor,
  FormControl,
  FormGroup,
  NgControl,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import {MatFormFieldModule} from '@angular/material/form-field';
import {MatSelectModule} from '@angular/material/select';

/**
 * Wraps a `mat-select` with a fixed set of options and a shared error message.
 *
 * The component doesn't keep a value of its own. It reuses the `FormControl` that the parent
 * form created for it and hands that control to the inner `mat-select`.
 */
@Component({
  selector: 'example-language-select',
  template: `
    <mat-form-field>
      <mat-label>Language</mat-label>
      <mat-select [formControl]="control">
        @for (language of languages; track language.value) {
          <mat-option [value]="language.value">{{language.label}}</mat-option>
        }
      </mat-select>
      @if (control.hasError('required')) {
        <mat-error>Please select a language</mat-error>
      }
    </mat-form-field>
  `,
  imports: [MatFormFieldModule, MatSelectModule, ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LanguageSelect implements ControlValueAccessor {
  private _ngControl = inject(NgControl, {self: true});

  protected readonly languages = [
    {value: 'en', label: 'English'},
    {value: 'uk', label: 'Ukrainian'},
    {value: 'pt', label: 'Portuguese'},
  ];

  /** The control created by the parent form (e.g. through `formControlName`). */
  protected get control(): FormControl {
    return this._ngControl.control as FormControl;
  }

  constructor() {
    // `formControlName` requires a value accessor on its element. The inner `mat-select` is bound
    // to the same control, so this component only needs to satisfy that requirement.
    this._ngControl.valueAccessor = this;
  }

  writeValue(): void {}
  registerOnChange(): void {}
  registerOnTouched(): void {}
}

/**
 * @title Wrapping an existing Material control
 */
@Component({
  selector: 'form-field-wrapped-control-example',
  templateUrl: 'form-field-wrapped-control-example.html',
  imports: [ReactiveFormsModule, LanguageSelect],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FormFieldWrappedControlExample {
  protected readonly form = new FormGroup({
    language: new FormControl('', {nonNullable: true, validators: [Validators.required]}),
  });
}
