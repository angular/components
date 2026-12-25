import {ComponentFixture, TestBed} from '@angular/core/testing';
import {MATERIAL_ANIMATIONS} from '@angular/material/core';
import {HarnessLoader} from '@angular/cdk/testing';
import {TestbedHarnessEnvironment} from '@angular/cdk/testing/testbed';
import {MatButtonHarness} from '@angular/material/button/testing';
import {MatDialogHarness} from '@angular/material/dialog/testing';
import {MatFormFieldHarness} from '@angular/material/form-field/testing';
import {MatInputHarness} from '@angular/material/input/testing';
import {FormFieldWrappedPickerExample} from './form-field-wrapped-picker-example';

describe('FormFieldWrappedPickerExample', () => {
  let fixture: ComponentFixture<FormFieldWrappedPickerExample>;
  let loader: HarnessLoader;
  let rootLoader: HarnessLoader;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [{provide: MATERIAL_ANIMATIONS, useValue: {animationsDisabled: true}}],
    });
    fixture = TestBed.createComponent(FormFieldWrappedPickerExample);
    fixture.detectChanges();
    loader = TestbedHarnessEnvironment.loader(fixture);
    rootLoader = TestbedHarnessEnvironment.documentRootLoader(fixture);
  });

  function getControl() {
    return fixture.componentInstance['form'].controls.salesPerson;
  }

  async function openDialog() {
    const button = await loader.getHarness(MatButtonHarness.with({selector: '[matSuffix]'}));
    await button.click();
    return rootLoader.getHarness(MatDialogHarness);
  }

  it('should show the name of the user that matches the id of the parent control', async () => {
    getControl().setValue(2);
    const input = await loader.getHarness(MatInputHarness);
    expect(await input.getValue()).toBe('Grace Hopper');
  });

  it('should set the id of the picked user on the parent control', async () => {
    const dialog = await openDialog();
    await (await dialog.getHarness(MatButtonHarness.with({text: 'Margaret Hamilton'}))).click();

    expect(getControl().value).toBe(3);
    expect(getControl().touched).toBe(true);
    const input = await loader.getHarness(MatInputHarness);
    expect(await input.getValue()).toBe('Margaret Hamilton');
  });

  it('should mark the control as touched without changing it when the dialog is cancelled', async () => {
    const dialog = await openDialog();
    await (await dialog.getHarness(MatButtonHarness.with({text: 'Cancel'}))).click();

    expect(getControl().value).toBeNull();
    expect(getControl().touched).toBe(true);
  });

  it('should show the error of the parent control when the dialog is cancelled', async () => {
    const formField = await loader.getHarness(MatFormFieldHarness);
    expect(await formField.getTextErrors()).toEqual([]);

    const dialog = await openDialog();
    await (await dialog.getHarness(MatButtonHarness.with({text: 'Cancel'}))).click();

    expect(await formField.getTextErrors()).toEqual(['Please choose a user']);
  });
});
