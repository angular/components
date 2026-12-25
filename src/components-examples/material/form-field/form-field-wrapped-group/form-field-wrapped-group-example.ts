import {ChangeDetectionStrategy, Component, inject} from '@angular/core';
import {
  ControlContainer,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import {MatFormFieldModule} from '@angular/material/form-field';
import {MatInputModule} from '@angular/material/input';

/**
 * Groups the fields of an address, together with their labels and error messages.
 *
 * The component has no form model of its own. It is used with `formGroupName`, injects the
 * `ControlContainer` that directive provides, and binds the group to its template with `formGroup`.
 */
@Component({
  selector: 'example-address-field',
  template: `
    <ng-container [formGroup]="group">
    <mat-form-field>
      <mat-label>Street</mat-label>
      <input matInput formControlName="street" />
      <mat-error>Please enter a street</mat-error>
    </mat-form-field>
    <mat-form-field>
      <mat-label>Zip code</mat-label>
      <input matInput formControlName="zipCode" />
      <mat-error>Please enter a zip code</mat-error>
    </mat-form-field>
    <mat-form-field>
      <mat-label>City</mat-label>
      <input matInput formControlName="city" />
      <mat-error>Please enter a city</mat-error>
    </mat-form-field>
    </ng-container>
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
    }
  `,
  imports: [MatFormFieldModule, MatInputModule, ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AddressField {
  private _container = inject(ControlContainer, {self: true});

  /** The group that the parent form created for this component through `formGroupName`. */
  protected get group(): FormGroup {
    return this._container.control as FormGroup;
  }
}

/**
 * @title Wrapping a group of Material controls
 */
@Component({
  selector: 'form-field-wrapped-group-example',
  templateUrl: 'form-field-wrapped-group-example.html',
  imports: [ReactiveFormsModule, AddressField],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FormFieldWrappedGroupExample {
  protected readonly form = new FormGroup({
    customer: new FormGroup({
      address: new FormGroup({
        street: new FormControl('', {nonNullable: true, validators: [Validators.required]}),
        zipCode: new FormControl('', {nonNullable: true, validators: [Validators.required]}),
        city: new FormControl('', {nonNullable: true, validators: [Validators.required]}),
      }),
    }),
  });
}
