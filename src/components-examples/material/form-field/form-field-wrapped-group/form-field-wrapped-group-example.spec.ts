import {ComponentFixture, TestBed} from '@angular/core/testing';
import {HarnessLoader} from '@angular/cdk/testing';
import {TestbedHarnessEnvironment} from '@angular/cdk/testing/testbed';
import {MatFormFieldHarness} from '@angular/material/form-field/testing';
import {MatInputHarness} from '@angular/material/input/testing';
import {FormFieldWrappedGroupExample} from './form-field-wrapped-group-example';

describe('FormFieldWrappedGroupExample', () => {
  let fixture: ComponentFixture<FormFieldWrappedGroupExample>;
  let loader: HarnessLoader;

  beforeEach(() => {
    fixture = TestBed.createComponent(FormFieldWrappedGroupExample);
    fixture.detectChanges();
    loader = TestbedHarnessEnvironment.loader(fixture);
  });

  function getAddress() {
    return fixture.componentInstance['form'].controls.customer.controls.address;
  }

  it('should write the values of the nested group to the inputs', async () => {
    getAddress().setValue({street: 'Main St 1', zipCode: '1000', city: 'Lisbon'});
    const inputs = await loader.getAllHarnesses(MatInputHarness);
    expect(await Promise.all(inputs.map(input => input.getValue()))).toEqual([
      'Main St 1',
      '1000',
      'Lisbon',
    ]);
  });

  it('should update the nested group when typing', async () => {
    const [street] = await loader.getAllHarnesses(MatInputHarness);
    await street.setValue('Main St 1');

    expect(getAddress().controls.street.value).toBe('Main St 1');
    expect(getAddress().controls.street.dirty).toBe(true);
  });

  it('should show the errors of the nested controls once they are touched', async () => {
    const formFields = await loader.getAllHarnesses(MatFormFieldHarness);
    expect(await formFields[0].getTextErrors()).toEqual([]);

    getAddress().markAllAsTouched();

    expect(await formFields[0].getTextErrors()).toEqual(['Please enter a street']);
    expect(await formFields[1].getTextErrors()).toEqual(['Please enter a zip code']);
    expect(await formFields[2].getTextErrors()).toEqual(['Please enter a city']);
  });
});
