/**
 * @license
 * Copyright Google LLC All Rights Reserved.
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://angular.dev/license
 */
import {ChangeDetectionStrategy, Component, ViewChild} from '@angular/core';
import {ComponentFixture, TestBed} from '@angular/core/testing';
import {CdkTreeModule} from './index';
import {CdkTree} from './tree';

describe('CdkTree childrenAccessor resolution', () => {
  function createFlat() {
    const fixture = TestBed.createComponent(FlatAccessorTreeApp);
    fixture.detectChanges();
    return fixture;
  }

  function getRenderedText(fixture: ComponentFixture<unknown>): string[] {
    return Array.from<HTMLElement>(fixture.nativeElement.querySelectorAll('cdk-tree-node')).map(n =>
      n.textContent!.trim(),
    );
  }

  it('should not resolve the children of collapsed nodes in a flat tree', () => {
    const fixture = createFlat();

    expect(fixture.componentInstance.getChildren).not.toHaveBeenCalled();
    expect(getRenderedText(fixture)).toEqual(['a', 'b', 'c']);
  });

  it('should only resolve the children of the nodes that are expanded', () => {
    const fixture = createFlat();
    const {tree, data, getChildren} = fixture.componentInstance;

    tree.expand(data[1]);
    fixture.detectChanges();

    expect(getChildren.calls.allArgs().map(args => args[0].id)).toEqual(['b']);
    expect(getRenderedText(fixture)).toEqual(['a', 'b', 'b0', 'b1', 'c']);

    // Nodes that are further down (b0, b1) are collapsed so they shouldn't be resolved either.
    expect(getChildren).toHaveBeenCalledTimes(1);
  });

  it('should resolve the children when a nested node is expanded', () => {
    const fixture = createFlat();
    const {tree, data, getChildren} = fixture.componentInstance;

    tree.expand(data[1]);
    fixture.detectChanges();
    getChildren.calls.reset();

    tree.expand(data[1].children[0]);
    fixture.detectChanges();

    expect(getChildren.calls.allArgs().map(args => args[0].id)).toEqual(['b', 'b0']);
    expect(getRenderedText(fixture)).toEqual(['a', 'b', 'b0', 'b0.0', 'b0.1', 'b1', 'c']);
  });

  it('should have the correct aria attributes for nodes that were revealed by expanding', () => {
    const fixture = createFlat();
    const {tree, data} = fixture.componentInstance;

    tree.expand(data[1]);
    fixture.detectChanges();
    tree.expand(data[1].children[0]);
    fixture.detectChanges();

    const nodes = Array.from<HTMLElement>(fixture.nativeElement.querySelectorAll('cdk-tree-node'));
    const read = (attr: string) => nodes.map(n => n.getAttribute(attr));

    expect(read('aria-level')).toEqual(['1', '1', '2', '3', '3', '2', '1']);
    expect(read('aria-posinset')).toEqual(['1', '2', '1', '1', '2', '2', '3']);
    expect(read('aria-setsize')).toEqual(['3', '3', '2', '2', '2', '2', '3']);
    expect(read('aria-expanded')).toEqual([null, 'true', 'true', null, null, null, 'false']);
  });

  it('should hide the children again when collapsing and show them when re-expanding', () => {
    const fixture = createFlat();
    const {tree, data} = fixture.componentInstance;

    tree.expand(data[1]);
    fixture.detectChanges();
    tree.collapse(data[1]);
    fixture.detectChanges();
    expect(getRenderedText(fixture)).toEqual(['a', 'b', 'c']);

    tree.expand(data[1]);
    fixture.detectChanges();
    expect(getRenderedText(fixture)).toEqual(['a', 'b', 'b0', 'b1', 'c']);
  });

  it('should render all of the nodes when calling expandAll', () => {
    const fixture = createFlat();
    const {tree} = fixture.componentInstance;

    tree.expandAll();
    fixture.detectChanges();

    expect(getRenderedText(fixture)).toEqual(['a', 'b', 'b0', 'b0.0', 'b0.1', 'b1', 'c', 'c0']);
  });

  it('should resolve the children of each node once in a nested tree that renders them', () => {
    const fixture = TestBed.createComponent(NestedAccessorTreeApp);
    fixture.detectChanges();

    // The children of nested nodes are rendered even when collapsed (they're hidden through CSS)
    // so all of them have to be resolved, but only once.
    const ids = fixture.componentInstance.getChildren.calls.allArgs().map(args => args[0].id);
    expect(ids.slice().sort()).toEqual(['a', 'b', 'b0', 'b0.0', 'b0.1', 'b1', 'c', 'c0']);
    expect(fixture.nativeElement.querySelectorAll('cdk-nested-tree-node').length).toBe(8);

    // Expanding shouldn't resolve anything for the nodes that are already rendered.
    fixture.componentInstance.getChildren.calls.reset();
    fixture.componentInstance.tree.expand(fixture.componentInstance.data[1]);
    fixture.detectChanges();
    expect(fixture.componentInstance.getChildren.calls.allArgs().map(args => args[0].id)).toEqual([
      'b',
    ]);
  });

  it('should have aria attributes for the collapsed children of a nested tree', () => {
    const fixture = TestBed.createComponent(NestedAccessorTreeApp);
    fixture.detectChanges();
    fixture.componentInstance.tree.expand(fixture.componentInstance.data[0]);
    fixture.detectChanges();

    const nodes = Array.from<HTMLElement>(
      fixture.nativeElement.querySelectorAll('cdk-nested-tree-node'),
    );
    expect(nodes.map(n => n.getAttribute('aria-level'))).toEqual([
      '1',
      '1',
      '2',
      '3',
      '3',
      '2',
      '1',
      '2',
    ]);
    expect(nodes.map(n => n.getAttribute('aria-posinset'))).toEqual([
      '1',
      '2',
      '1',
      '1',
      '2',
      '2',
      '3',
      '1',
    ]);
    expect(nodes.map(n => n.getAttribute('aria-setsize'))).toEqual([
      '3',
      '3',
      '2',
      '2',
      '2',
      '2',
      '3',
      '1',
    ]);
  });

  it('should not resolve the children of a nested node until its outlet is rendered', () => {
    const fixture = TestBed.createComponent(NestedConditionalAccessorTreeApp);
    fixture.detectChanges();
    const {tree, data, getChildren} = fixture.componentInstance;

    expect(getChildren).not.toHaveBeenCalled();
    expect(fixture.nativeElement.querySelectorAll('cdk-nested-tree-node').length).toBe(3);

    tree.expand(data[1]);
    fixture.detectChanges();

    // Only the expanded node is resolved (once by the tree and once by the node itself).
    const ids = getChildren.calls.allArgs().map(args => args[0].id);
    expect(ids.length).toBeGreaterThan(0);
    expect(ids.every(id => id === 'b')).toBe(true);
    expect(fixture.nativeElement.querySelectorAll('cdk-nested-tree-node').length).toBe(5);

    const nodes = Array.from<HTMLElement>(
      fixture.nativeElement.querySelectorAll('cdk-nested-tree-node'),
    );
    expect(nodes.map(n => n.getAttribute('aria-level'))).toEqual(['1', '1', '2', '2', '1']);
    expect(nodes.map(n => n.getAttribute('aria-posinset'))).toEqual(['1', '2', '1', '2', '3']);
    expect(nodes.map(n => n.getAttribute('aria-setsize'))).toEqual(['3', '3', '2', '2', '3']);

    tree.collapse(data[1]);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('cdk-nested-tree-node').length).toBe(3);

    tree.expand(data[1]);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('cdk-nested-tree-node').length).toBe(5);
  });
});

interface AccessorNode {
  id: string;
  children: AccessorNode[];
}

function accessorData(): AccessorNode[] {
  const leaf = (id: string): AccessorNode => ({id, children: []});
  return [
    leaf('a'),
    {
      id: 'b',
      children: [{id: 'b0', children: [leaf('b0.0'), leaf('b0.1')]}, leaf('b1')],
    },
    {id: 'c', children: [leaf('c0')]},
  ];
}

@Component({
  template: `
    <cdk-tree [dataSource]="data" [childrenAccessor]="getChildren" [expansionKey]="key">
      <cdk-tree-node *cdkTreeNodeDef="let node" [isExpandable]="node.children.length > 0">
        {{node.id}}
      </cdk-tree-node>
    </cdk-tree>
  `,
  imports: [CdkTreeModule],
  changeDetection: ChangeDetectionStrategy.Eager,
})
class FlatAccessorTreeApp {
  @ViewChild(CdkTree) tree!: CdkTree<AccessorNode>;
  data = accessorData();
  key = (node: AccessorNode) => node.id;
  getChildren = jasmine.createSpy('getChildren').and.callFake((n: AccessorNode) => n.children);
}

@Component({
  template: `
    <cdk-tree [dataSource]="data" [childrenAccessor]="getChildren" [expansionKey]="key"
        nodeType="nested">
      <cdk-nested-tree-node *cdkTreeNodeDef="let node" [isExpandable]="node.children.length > 0">
        {{node.id}}
        <ng-template cdkTreeNodeOutlet></ng-template>
      </cdk-nested-tree-node>
    </cdk-tree>
  `,
  imports: [CdkTreeModule],
  changeDetection: ChangeDetectionStrategy.Eager,
})
class NestedAccessorTreeApp {
  @ViewChild(CdkTree) tree!: CdkTree<AccessorNode>;
  data = accessorData();
  key = (node: AccessorNode) => node.id;
  getChildren = jasmine.createSpy('getChildren').and.callFake((n: AccessorNode) => n.children);
}

@Component({
  template: `
    <cdk-tree #tree [dataSource]="data" [childrenAccessor]="getChildren" [expansionKey]="key"
        nodeType="nested">
      <cdk-nested-tree-node *cdkTreeNodeDef="let node" [isExpandable]="node.children.length > 0">
        {{node.id}}
        @if (tree.isExpanded(node)) {
          <div role="group"><ng-template cdkTreeNodeOutlet></ng-template></div>
        }
      </cdk-nested-tree-node>
    </cdk-tree>
  `,
  imports: [CdkTreeModule],
  changeDetection: ChangeDetectionStrategy.Eager,
})
class NestedConditionalAccessorTreeApp {
  @ViewChild(CdkTree) tree!: CdkTree<AccessorNode>;
  data = accessorData();
  key = (node: AccessorNode) => node.id;
  getChildren = jasmine.createSpy('getChildren').and.callFake((n: AccessorNode) => n.children);
}
