import {SortedCollection} from './collection';
import {HasElement} from './element';
import {
  signal,
  Component,
  ElementRef,
  inject,
  OnDestroy,
  afterNextRender,
  Input,
} from '@angular/core';
import {waitForMicrotasks} from '../testing/test-helpers';
import {ComponentFixture, TestBed} from '@angular/core/testing';
import {By} from '@angular/platform-browser';

describe('SortedCollection with real directives', () => {
  let fixture: ComponentFixture<TestComponent>;
  let testComponent: TestComponent;
  let collectionDirective: TestCollectionComponent;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [],
    });

    fixture = TestBed.createComponent(TestComponent);
    testComponent = fixture.componentInstance;

    fixture.detectChanges();
    await waitForMicrotasks();

    const collectionEl = fixture.debugElement.query(By.directive(TestCollectionComponent));
    collectionDirective = collectionEl.injector.get(TestCollectionComponent);
  });

  afterEach(() => {
    collectionDirective._collection.stopObserving();
  });

  it('should register items initially', () => {
    const orderedItems = collectionDirective._collection.orderedItems();
    expect(orderedItems.length).toBe(3);
    expect(orderedItems[0].value).toBe('A');
    expect(orderedItems[2].value).toBe('C');
  });

  it('should unregister items when removed from DOM', async () => {
    testComponent.items.set(['A', 'C']);
    fixture.detectChanges();
    await waitForMicrotasks();

    const orderedItems = collectionDirective._collection.orderedItems();
    expect(orderedItems.length).toBe(2);
    expect(orderedItems[0].value).toBe('A');
    expect(orderedItems[1].value).toBe('C');
  });

  it('should maintain initial collection order before shuffling', () => {
    const orderedItems = collectionDirective._collection.orderedItems();

    expect(orderedItems.length).toBe(3);
    expect(orderedItems[0].value).toBe('A');
    expect(orderedItems[2].value).toBe('C');
  });

  it('should update collection order when items are shuffled', async () => {
    testComponent.items.set(['C', 'B', 'A']);
    fixture.detectChanges();
    await waitForMicrotasks();

    const orderedItems = collectionDirective._collection.orderedItems();

    expect(orderedItems.length).toBe(3);
    expect(orderedItems[0].value).toBe('C');
    expect(orderedItems[2].value).toBe('A');
  });

  it('should not update collection if the DOM changes but the items have not moved', async () => {
    const collection = collectionDirective._collection;
    const previousItems = collection.orderedItems();

    collectionDirective.element.appendChild(document.createElement('div'));
    await waitForMicrotasks();

    expect(collection.orderedItems()).toBe(previousItems);
  });
});

describe('SortedCollection lazy sorting', () => {
  it('should sort lazily once on read when registering many items', () => {
    const collection = new SortedCollection<HasElement & {value: number}>();
    const container = document.createElement('div');
    const items = Array.from({length: 100}, (_, value) => ({
      element: container.appendChild(document.createElement('div')),
      value,
    }));
    const spy = spyOn(Node.prototype, 'compareDocumentPosition').and.callThrough();

    for (const item of [...items].reverse()) {
      collection.register(item);
    }

    expect(spy).not.toHaveBeenCalled();
    expect(collection.orderedItems().map(item => item.value)).toEqual(
      items.map(item => item.value),
    );
    expect(spy.calls.count()).toBeLessThan(1000);

    // Subsequent reads should return the cached array without re-sorting.
    const callCountAfterFirstRead = spy.calls.count();
    expect(collection.orderedItems().length).toBe(100);
    expect(spy.calls.count()).toBe(callCountAfterFirstRead);
  });

  it('should sort lazily without DOM comparisons when clearing all items', () => {
    const collection = new SortedCollection<HasElement & {value: number}>();
    const container = document.createElement('div');
    const items = Array.from({length: 100}, (_, value) => ({
      element: container.appendChild(document.createElement('div')),
      value,
    }));

    for (const item of items) {
      collection.register(item);
    }
    expect(collection.orderedItems().length).toBe(100);

    const spy = spyOn(Node.prototype, 'compareDocumentPosition').and.callThrough();

    for (const item of items) {
      collection.unregister(item);
    }

    expect(collection.orderedItems()).toEqual([]);
    expect(spy).not.toHaveBeenCalled();
  });

  it('should stay ordered when DOM nodes are reordered before registering a new item', () => {
    const collection = new SortedCollection<HasElement & {value: string}>();
    const container = document.createElement('div');
    const items = ['A', 'B', 'C'].map(value => ({
      element: container.appendChild(document.createElement('div')),
      value,
    }));

    for (const item of items) {
      collection.register(item);
    }
    expect(collection.orderedItems().map(item => item.value)).toEqual(['A', 'B', 'C']);

    // Reorder existing nodes synchronously before any MutationObserver callback runs,
    // then register a new item.
    container.appendChild(items[1].element);
    container.appendChild(items[0].element);
    const itemD = {
      element: container.appendChild(document.createElement('div')),
      value: 'D',
    };
    collection.register(itemD);

    expect(collection.orderedItems().map(item => item.value)).toEqual(['C', 'B', 'A', 'D']);
  });
});

@Component({
  selector: 'testCollection',
  template: '<ng-content />',
})
class TestCollectionComponent implements HasElement, OnDestroy {
  readonly _collection = new SortedCollection<TestItemComponent>();
  readonly element = inject(ElementRef).nativeElement as HTMLElement;

  constructor() {
    afterNextRender(() => {
      this._collection.startObserving(this.element);
    });
  }

  ngOnDestroy() {
    this._collection.stopObserving();
  }
}

@Component({
  selector: 'testItem',
  template: `<div>{{value}}</div>`,
})
class TestItemComponent implements HasElement, OnDestroy {
  readonly element = inject(ElementRef).nativeElement as HTMLElement;
  private readonly _parent = inject(TestCollectionComponent);

  @Input() value!: string;

  constructor() {
    afterNextRender(() => {
      this._parent._collection.register(this);
    });
  }

  ngOnDestroy() {
    this._parent._collection.unregister(this);
  }
}

@Component({
  template: `
    <testCollection>
      @for (item of items(); track item) {
        <testItem [value]="item" />
      }
    </testCollection>
  `,
  imports: [TestCollectionComponent, TestItemComponent],
})
class TestComponent {
  readonly items = signal(['A', 'B', 'C']);
}
