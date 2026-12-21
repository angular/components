import {TestBed} from '@angular/core/testing';
import {TestbedHarnessEnvironment} from '@angular/cdk/testing/testbed';
import {MatSelectHarness} from '@angular/material/select/testing';
import {SelectReactiveFormExample} from './select-reactive-form-example';

describe('SelectReactiveFormExample', () => {
  it('should keep the trigger text in sync with the selected food', async () => {
    const fixture = TestBed.createComponent(SelectReactiveFormExample);
    const loader = TestbedHarnessEnvironment.loader(fixture);
    const select = await loader.getHarness(MatSelectHarness);
    const {form} = fixture.componentInstance;

    expect(await select.getValueText()).toBe('Pizza');
    fixture.nativeElement.querySelector('input[type="checkbox"]').click();
    expect(await select.getValueText()).toBe('Pizza, selected');
    expect(form.controls.food.value).toBe('pizza-1');

    await select.clickOptions({text: 'Tacos'});
    expect(await select.getValueText()).toBe('Tacos, selected');
    expect(form.controls.food.value).toBe('tacos-2');
    expect(form.controls.nativeFood.value).toBe('pizza-1');

    await select.clickOptions({text: 'None'});
    expect(await select.getValueText()).toBe('');
  });
});
