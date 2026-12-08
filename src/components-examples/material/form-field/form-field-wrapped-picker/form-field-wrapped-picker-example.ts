import {ChangeDetectionStrategy, ChangeDetectorRef, Component, inject} from '@angular/core';
import {
  ControlValueAccessor,
  FormControl,
  FormGroup,
  NgControl,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import {MatButtonModule} from '@angular/material/button';
import {ErrorStateMatcher} from '@angular/material/core';
import {MatDialog, MatDialogModule} from '@angular/material/dialog';
import {MatFormFieldModule} from '@angular/material/form-field';
import {MatIconModule} from '@angular/material/icon';
import {MatInputModule} from '@angular/material/input';

interface User {
  id: number;
  name: string;
}

const USERS: User[] = [
  {id: 1, name: 'Ada Lovelace'},
  {id: 2, name: 'Grace Hopper'},
  {id: 3, name: 'Margaret Hamilton'},
];

/** Dialog that lists the users and closes with the id of the one that was picked. */
@Component({
  selector: 'example-user-picker-dialog',
  template: `
    <h2 mat-dialog-title>Choose a user</h2>
    <mat-dialog-content>
      @for (user of users; track user.id) {
        <button mat-button [mat-dialog-close]="user.id">{{user.name}}</button>
      }
    </mat-dialog-content>
    <mat-dialog-actions>
      <button mat-button [mat-dialog-close]="null">Cancel</button>
    </mat-dialog-actions>
  `,
  styles: `
    mat-dialog-content {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
    }
  `,
  imports: [MatButtonModule, MatDialogModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UserPickerDialog {
  protected readonly users = USERS;
}

/**
 * Shows the name of the picked user and opens a dialog to change it. The value of the control is
 * the id of the user, so the component implements `ControlValueAccessor` to convert between the
 * two.
 */
@Component({
  selector: 'example-user-picker',
  template: `
    <mat-form-field>
      <mat-label>Sales person</mat-label>
      <input
        matInput
        readonly
        [formControl]="displayControl"
        [errorStateMatcher]="errorStateMatcher"
        (click)="open()" />
      <button mat-icon-button matSuffix type="button" aria-label="Choose a user" (click)="open()">
        <mat-icon>person_search</mat-icon>
      </button>
      <mat-error>Please choose a user</mat-error>
    </mat-form-field>
  `,
  imports: [
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    ReactiveFormsModule,
  ],
})
export class UserPicker implements ControlValueAccessor {
  private _changeDetectorRef = inject(ChangeDetectorRef);
  private _dialog = inject(MatDialog);
  private _ngControl = inject(NgControl, {self: true});
  private _onChange: (value: number) => void = () => {};
  private _onTouched: () => void = () => {};

  /**
   * Holds the name that the `input` displays. The `input` is bound to a control of its own so that
   * `mat-form-field` can show the error state that the matcher below calculates.
   */
  protected readonly displayControl = new FormControl('');

  /** Shows the error of the parent control, which the inner `input` doesn't know about. */
  protected readonly errorStateMatcher: ErrorStateMatcher = {
    isErrorState: () => !!this._ngControl.invalid && !!this._ngControl.touched,
  };

  constructor() {
    this._ngControl.valueAccessor = this;
  }

  protected open() {
    this._dialog
      .open<UserPickerDialog, void, number>(UserPickerDialog)
      .afterClosed()
      .subscribe(id => {
        if (id != null) {
          this.writeValue(id);
          this._onChange(id);
        }
        this._onTouched();
        // The error state is checked during change detection, which the dialog doesn't trigger.
        this._changeDetectorRef.markForCheck();
      });
  }

  writeValue(id: number | null): void {
    this.displayControl.setValue(USERS.find(user => user.id === id)?.name ?? '');
  }

  registerOnChange(fn: (value: number) => void): void {
    this._onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this._onTouched = fn;
  }
}

/**
 * @title Wrapping a control that picks a value in a dialog
 */
@Component({
  selector: 'form-field-wrapped-picker-example',
  templateUrl: 'form-field-wrapped-picker-example.html',
  imports: [ReactiveFormsModule, UserPicker],
})
export class FormFieldWrappedPickerExample {
  protected readonly form = new FormGroup({
    salesPerson: new FormControl<number | null>(null, [Validators.required]),
  });
}
