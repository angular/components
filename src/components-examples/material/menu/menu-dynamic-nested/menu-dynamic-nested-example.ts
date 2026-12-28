import {Component, input, viewChild} from '@angular/core';
import {MatButtonModule} from '@angular/material/button';
import {MatMenu, MatMenuModule} from '@angular/material/menu';

/** Data describing a single menu item. Items with `children` open a sub-menu. */
export interface MenuNode {
  label: string;
  disabled?: boolean;
  children?: MenuNode[];
}

/** Menu that renders a list of nodes and recursively creates a sub-menu for each nested list. */
@Component({
  selector: 'dynamic-menu',
  templateUrl: 'dynamic-menu.html',
  imports: [MatMenuModule],
})
export class DynamicMenu {
  readonly nodes = input.required<MenuNode[]>();
  readonly menu = viewChild.required(MatMenu);
}

/**
 * @title Nested menu using dynamic data
 */
@Component({
  selector: 'menu-dynamic-nested-example',
  templateUrl: 'menu-dynamic-nested-example.html',
  imports: [DynamicMenu, MatButtonModule, MatMenuModule],
})
export class MenuDynamicNestedExample {
  readonly animals: MenuNode[] = [
    {
      label: 'Vertebrates',
      children: [
        {
          label: 'Fishes',
          children: [{label: 'Baikal oilfish'}, {label: 'Bala shark'}, {label: 'Ballan wrasse'}],
        },
        {
          label: 'Reptiles',
          children: [{label: 'Banded Day Gecko'}, {label: 'Velociraptor', disabled: true}],
        },
        {label: 'Birds'},
        {label: 'Mammals'},
      ],
    },
    {
      label: 'Invertebrates',
      children: [{label: 'Insects'}, {label: 'Molluscs'}, {label: 'Crustaceans'}],
    },
  ];
}
