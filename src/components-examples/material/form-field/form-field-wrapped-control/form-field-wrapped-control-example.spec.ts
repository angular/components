import {ComponentFixture, TestBed} from '@angular/core/testing';
import {HarnessLoader} from '@angular/cdk/testing';
import {TestbedHarnessEnvironment} from '@angular/cdk/testing/testbed';
import {MatFormFieldHarness} from '@angular/material/form-field/testing';
import {MatSelectHarness} from '@angular/material/select/testing';
import {FormFieldWrappedControlExample} from './form-field-wrapped-control-example';

describe('FormFieldWrappedControlExample', () => {
  let fixture: ComponentFixture<FormFieldWrappedControlExample>;
  let loader: HarnessLoader;

  beforeEach(() => {
    fixture = TestBed.createComponent(FormFieldWrappedControlExample);
    fixture.detectChanges();
    loader = TestbedHarnessEnvironment.loader(fixture);
  });

  it('should write the value of the parent control to the wrapped select', async () => {
    fixture.componentInstance['form'].controls.language.setValue('uk');
    const select = await loader.getHarness(MatSelectHarness);
    expect(await select.getValueText()).toBe('Ukrainian');
  });

  it('should update the parent control and its state when an option is picked', async () => {
    const control = fixture.componentInstance['form'].controls.language;
    const select = await loader.getHarness(MatSelectHarness);

    await select.clickOptions({text: 'English'});

    expect(control.value).toBe('en');
    expect(control.dirty).toBe(true);
  });

  it('should show the error of the parent control once it is touched', async () => {
    const formField = await loader.getHarness(MatFormFieldHarness);
    expect(await formField.getTextErrors()).toEqual([]);

    const select = await loader.getHarness(MatSelectHarness);
    await select.open();
    await select.close();
    await select.blur();

    expect(await formField.getTextErrors()).toEqual(['Please select a language']);
  });

  it('should show the error when the parent marks the control as touched', async () => {
    const formField = await loader.getHarness(MatFormFieldHarness);
    fixture.componentInstance['form'].markAllAsTouched();

    expect(await formField.getTextErrors()).toEqual(['Please select a language']);
  });
});
