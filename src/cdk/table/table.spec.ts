import {BidiModule, Direction} from '../bidi';
import {CollectionViewer, DataSource} from '../collections';
import {
  AfterContentInit,
  AfterViewInit,
  AnimationCallbackEvent,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  ContentChild,
  ContentChildren,
  Input,
  QueryList,
  Type,
  ViewChild,
  inject,
  signal,
} from '@angular/core';
import {By} from '@angular/platform-browser';
import {ComponentFixture, TestBed} from '@angular/core/testing';
import {BehaviorSubject, Observable, combineLatest, of as observableOf} from 'rxjs';
import {map} from 'rxjs/operators';
import {CdkColumnDef} from './cell';
import {
  CdkTableModule,
  STICKY_POSITIONING_LISTENER,
  StickyPositioningListener,
  StickyUpdate,
} from './index';
import {CdkCellOutlet, CdkHeaderRowDef, CdkNoDataRow, CdkRowDef} from './row';
import {CdkTable} from './table';
import {
  getTableDuplicateColumnNameError,
  getTableMissingMatchingRowDefError,
  getTableMissingRowDefsError,
  getTableMultipleDefaultRowDefsError,
  getTableUnknownColumnError,
  getTableUnknownDataSourceError,
} from './table-errors';
import {CdkVirtualScrollViewport, ScrollingModule} from '../scrolling';
import {dispatchFakeEvent} from '../testing/private';

describe('CdkTable', () => {
  let fixture: ComponentFixture<any>;
  let component: any;
  let tableElement: HTMLElement;

  function setupTableTestApp<T>(componentType: Type<T>): ComponentFixture<T> {
    fixture = TestBed.createComponent(componentType);
    component = fixture.componentInstance;
    fixture.detectChanges();

    tableElement = fixture.nativeElement.querySelector('.cdk-table');
    return fixture;
  }

  describe('in a typical simple use case', () => {
    let dataSource: FakeDataSource;
    let table: CdkTable<TestData>;

    describe('should initialize', () => {
      it('with a connected data source', () => {
        createComponent();
        expect(table.dataSource).toBe(dataSource);
        expect(dataSource.isConnected).toBe(true);
        expect(component.contentChangedCount).toBe(1);
      });

      it('with a rendered header with the right number of header cells', () => {
        createComponent();
        const header = getHeaderRows(tableElement)[0];

        expect(header).toBeTruthy();
        expect(header.classList).toContain('customHeaderRowClass');
        expect(getHeaderCells(header).length).toBe(component.columnsToRender.length);
      });

      it('with rendered rows with right number of row cells', () => {
        createComponent();
        const rows = getRows(tableElement);

        expect(rows.length).toBe(dataSource.data.length);
        rows.forEach(row => {
          expect(row.classList).toContain('customRowClass');
          expect(getCells(row).length).toBe(component.columnsToRender.length);
        });
      });

      it('with column class names provided to header and data row cells', () => {
        createComponent();
        const header = getHeaderRows(tableElement)[0];
        getHeaderCells(header).forEach((headerCell, index) => {
          expect(headerCell.classList).toContain(`cdk-column-${component.columnsToRender[index]}`);
        });

        getRows(tableElement).forEach(row => {
          getCells(row).forEach((cell, index) => {
            expect(cell.classList).toContain(`cdk-column-${component.columnsToRender[index]}`);
          });
        });
      });

      it('with the right accessibility roles', () => {
        createComponent();
        expect(tableElement.getAttribute('role')).toBe('table');

        expect(getHeaderRows(tableElement)[0].getAttribute('role')).toBe('row');
        const header = getHeaderRows(tableElement)[0];
        getHeaderCells(header).forEach(cell => {
          expect(cell.getAttribute('role')).toBe('columnheader');
        });

        getRows(tableElement).forEach(row => {
          expect(row.getAttribute('role')).toBe('row');
          getCells(row).forEach(cell => {
            expect(cell.getAttribute('role')).toBe('cell');
          });
        });
      });
    });

    it('should disconnect the data source when table is destroyed', () => {
      const fixture = createComponent();
      expect(dataSource.isConnected).toBe(true);

      fixture.destroy();
      expect(dataSource.isConnected).toBe(false);
    });

    it('should re-render the rows when the data changes', () => {
      const fixture = createComponent();
      dataSource.addData();
      fixture.detectChanges();

      // Expect it to have emitted once on init, and once again for the data changes.
      expect(component.contentChangedCount).toBe(2);

      expect(getRows(tableElement).length).toBe(dataSource.data.length);

      // Check that the number of cells is correct
      getRows(tableElement).forEach(row => {
        expect(getCells(row).length).toBe(component.columnsToRender.length);
      });
    });

    it('should clear the `mostRecentCellOutlet` on destroy', () => {
      const fixture = createComponent();
      // Note: we cast the assertions here to booleans, because they may
      // contain circular objects which will throw Jasmine into an infinite
      // when its tries to stringify them to show a test failure.
      expect(!!CdkCellOutlet.mostRecentCellOutlet).toBe(true);

      fixture.destroy();

      expect(!!CdkCellOutlet.mostRecentCellOutlet).toBe(false);
    });

    describe('should correctly use the differ to add/remove/move rows', () => {
      function addInitialIndexAttribute() {
        // Each row receives an attribute 'initialIndex' the element's original place
        getRows(tableElement).forEach((row: Element, index: number) => {
          row.setAttribute('initialIndex', index.toString());
        });

        // Prove that the attributes match their indicies
        const initialRows = getRows(tableElement);
        expect(initialRows[0].getAttribute('initialIndex')).toBe('0');
        expect(initialRows[1].getAttribute('initialIndex')).toBe('1');
        expect(initialRows[2].getAttribute('initialIndex')).toBe('2');
      }

      it('when the data is heterogeneous', () => {
        createComponent();
        addInitialIndexAttribute();

        // Swap first and second data in data array
        const copiedData = component.dataSource!.data.slice();
        const temp = copiedData[0];
        copiedData[0] = copiedData[1];
        copiedData[1] = temp;

        // Remove the third element
        copiedData.splice(2, 1);

        // Add new data
        component.dataSource!.data = copiedData;
        component.dataSource!.addData();

        // Expect that the first and second rows were swapped and that the last row is new
        const changedRows = getRows(tableElement);
        expect(changedRows.length).toBe(3);
        expect(changedRows[0].getAttribute('initialIndex')).toBe('1');
        expect(changedRows[1].getAttribute('initialIndex')).toBe('0');
        expect(changedRows[2].getAttribute('initialIndex')).toBe(null);
      });

      it('when the data contains multiple occurrences of the same object instance', () => {
        createComponent();
        const obj = {value: true};
        component.dataSource!.data = [obj, obj, obj];
        addInitialIndexAttribute();

        const copiedData = component.dataSource!.data.slice();

        // Remove the third element and add a new different obj in the beginning.
        copiedData.splice(2, 1);
        copiedData.unshift({value: false});

        // Add new data
        component.dataSource!.data = copiedData;

        // Expect that two of the three rows still have an initial index. Not as concerned about
        // the order they are in, but more important that there was no unnecessary removes/inserts.
        const changedRows = getRows(tableElement);
        expect(changedRows.length).toBe(3);
        let numInitialRows = 0;
        changedRows.forEach(row => {
          if (row.getAttribute('initialIndex') !== null) {
            numInitialRows++;
          }
        });
        expect(numInitialRows).toBe(2);
      });
    });

    it('should destroy the views of all rows on destroy', () => {
      const fixture = createComponent();
      const rowViews = [table._headerRowOutlet, table._rowOutlet, table._footerRowOutlet].flatMap(
        ({viewContainer}) =>
          Array.from({length: viewContainer.length}, (_, index) => viewContainer.get(index)!),
      );

      // One header row, three data rows and one footer row.
      expect(rowViews.map(view => view.destroyed)).toEqual([false, false, false, false, false]);

      fixture.destroy();

      expect(rowViews.map(view => view.destroyed)).toEqual([true, true, true, true, true]);
    });

    it('should match the right table content with dynamic data', () => {
      const fixture = createComponent();
      const initialDataLength = dataSource.data.length;
      expect(dataSource.data.length).toBe(3);

      let data = dataSource.data;
      expectTableToMatchContent(tableElement, [
        ['Column A', 'Column B', 'Column C'],
        [data[0].a, data[0].b, data[0].c],
        [data[1].a, data[1].b, data[1].c],
        [data[2].a, data[2].b, data[2].c],
        ['Footer A', 'Footer B', 'Footer C'],
      ]);

      // Add data to the table and recreate what the rendered output should be.
      dataSource.addData();
      expect(dataSource.data.length).toBe(initialDataLength + 1); // Make sure data was added
      fixture.detectChanges();

      data = dataSource.data;
      expectTableToMatchContent(tableElement, [
        ['Column A', 'Column B', 'Column C'],
        [data[0].a, data[0].b, data[0].c],
        [data[1].a, data[1].b, data[1].c],
        [data[2].a, data[2].b, data[2].c],
        [data[3].a, data[3].b, data[3].c],
        ['Footer A', 'Footer B', 'Footer C'],
      ]);
    });

    it('should be able to dynamically change the columns for header and rows', () => {
      const fixture = createComponent();
      expect(dataSource.data.length).toBe(3);

      let data = dataSource.data;
      expectTableToMatchContent(tableElement, [
        ['Column A', 'Column B', 'Column C'],
        [data[0].a, data[0].b, data[0].c],
        [data[1].a, data[1].b, data[1].c],
        [data[2].a, data[2].b, data[2].c],
        ['Footer A', 'Footer B', 'Footer C'],
      ]);

      // Remove column_a and swap column_b/column_c.
      component.columnsToRender = ['column_c', 'column_b'];
      fixture.changeDetectorRef.markForCheck();
      fixture.detectChanges();

      let changedTableContent = [['Column C', 'Column B']];
      dataSource.data.forEach(rowData => changedTableContent.push([rowData.c, rowData.b]));

      data = dataSource.data;
      expectTableToMatchContent(tableElement, [
        ['Column C', 'Column B'],
        [data[0].c, data[0].b],
        [data[1].c, data[1].b],
        [data[2].c, data[2].b],
        ['Footer C', 'Footer B'],
      ]);
    });

    it('should be able to show a message when no data is being displayed', () => {
      const fixture = createComponent();
      expect(tableElement.querySelector('.cdk-no-data-row')).toBeFalsy();

      const originalData = dataSource.data;
      dataSource.data = [];
      fixture.detectChanges();

      const noDataRow = tableElement.querySelector('.cdk-no-data-row')!;
      expect(noDataRow).toBeTruthy();
      expect(noDataRow.getAttribute('role')).toBe('row');

      dataSource.data = originalData;
      fixture.detectChanges();

      // Expect it to have emitted once on init, once when empty, and again with original data.
      expect(component.contentChangedCount).toBe(3);

      expect(tableElement.querySelector('.cdk-no-data-row')).toBeFalsy();
    });

    it('should show the no data row if there is no data on init', () => {
      const fixture = TestBed.createComponent(SimpleCdkTableApp);
      fixture.componentInstance.dataSource.data = [];
      fixture.detectChanges();
      const tableElement = fixture.nativeElement.querySelector('.cdk-table');
      expect(tableElement.querySelector('.cdk-no-data-row')).toBeTruthy();
      expect(fixture.componentInstance.contentChangedCount).toBe(1);
    });

    function createComponent(): ComponentFixture<SimpleCdkTableApp> {
      const fixture = setupTableTestApp(SimpleCdkTableApp);

      component = fixture.componentInstance;
      dataSource = component.dataSource;
      table = component.table;

      fixture.detectChanges();
      return fixture;
    }
  });

  it('should render no rows when the data is null', () => {
    setupTableTestApp(NullDataCdkTableApp);
    fixture.detectChanges();

    expect(getRows(tableElement).length).toBe(0);

    // Emits that the data rows are changed even when the result is empty.
    expect(component.contentChangedCount).toBe(1);
  });

  it('should be able to render multiple header and footer rows', () => {
    setupTableTestApp(MultipleHeaderFooterRowsCdkTableApp);
    fixture.detectChanges();

    expectTableToMatchContent(tableElement, [
      ['first-header'],
      ['second-header'],
      ['first-footer'],
      ['second-footer'],
    ]);
  });

  it('should be able to project a caption', () => {
    setupTableTestApp(NativeHtmlTableWithCaptionApp);
    fixture.detectChanges();

    const caption = tableElement.querySelector('caption');

    expect(caption).toBeTruthy();
    expect(tableElement.firstElementChild).toBe(caption);
  });

  it('should be able to project colgroup and col', () => {
    setupTableTestApp(NativeHtmlTableWithColgroupAndCol);
    fixture.detectChanges();

    const colgroupsAndCols = Array.from(tableElement.querySelectorAll('colgroup, col'));

    expect(colgroupsAndCols.length).toBe(3);
    expect(colgroupsAndCols[0].childNodes[0]).toBe(colgroupsAndCols[1]);
    expect(colgroupsAndCols[2].parentNode!.nodeName.toLowerCase()).toBe('table');
    expect(colgroupsAndCols.map(e => e.nodeName.toLowerCase())).toEqual(['colgroup', 'col', 'col']);
  });

  it('should not throw if `renderRows` is called too early', () => {
    // Note that we don't call `detectChanges` here, because we're testing specifically
    // what happens when `renderRows` is called before the first change detection run.
    const fixture = TestBed.createComponent(SimpleCdkTableApp);
    const table = fixture.debugElement.query(By.directive(CdkTable))
      .componentInstance as CdkTable<unknown>;
    expect(() => table.renderRows()).not.toThrow();
  });

  it('should keep the rows in the DOM while a parent element is animating out', () => {
    TestBed.configureTestingModule({animationsEnabled: true});
    const fixture = setupTableTestApp(TableInsideLeaveAnimationApp);
    const expectedContent = [['Column A'], ['a_1'], ['a_2'], ['a_3'], ['Footer A']];
    expectTableToMatchContent(tableElement, expectedContent);

    fixture.componentInstance.showTable.set(false);
    fixture.detectChanges();

    // The parent element stays in the DOM until its animation is done.
    expect(tableElement.isConnected).toBe(true);
    expectTableToMatchContent(tableElement, expectedContent);

    fixture.componentInstance.leaveEvent!.animationComplete();
  });

  describe('with different data inputs other than data source', () => {
    let baseData: TestData[] = [
      {a: 'a_1', b: 'b_1', c: 'c_1'},
      {a: 'a_2', b: 'b_2', c: 'c_2'},
      {a: 'a_3', b: 'b_3', c: 'c_3'},
    ];

    beforeEach(() => {
      setupTableTestApp(CdkTableWithDifferentDataInputsApp);
    });

    it('should render with data array input', () => {
      const data = baseData.slice();
      component.dataSource = data;
      fixture.changeDetectorRef.markForCheck();
      fixture.detectChanges();

      const expectedRender = [
        ['Column A', 'Column B', 'Column C'],
        ['a_1', 'b_1', 'c_1'],
        ['a_2', 'b_2', 'c_2'],
        ['a_3', 'b_3', 'c_3'],
      ];
      expectTableToMatchContent(tableElement, expectedRender);

      // Push data to the array but neglect to tell the table, should be no change
      data.push({a: 'a_4', b: 'b_4', c: 'c_4'});

      expectTableToMatchContent(tableElement, expectedRender);

      // Notify table of the change, expect another row
      component.table.renderRows();
      fixture.detectChanges();

      expectedRender.push(['a_4', 'b_4', 'c_4']);
      expectTableToMatchContent(tableElement, expectedRender);

      // Remove a row and expect the change in rows
      data.pop();
      component.table.renderRows();

      expectedRender.pop();
      expectTableToMatchContent(tableElement, expectedRender);

      // Remove the data input entirely and expect no rows - just header.
      component.dataSource = null;
      fixture.changeDetectorRef.markForCheck();
      fixture.detectChanges();

      expectTableToMatchContent(tableElement, [expectedRender[0]]);

      // Add back the data to verify that it renders rows
      component.dataSource = data;
      fixture.changeDetectorRef.markForCheck();
      fixture.detectChanges();

      expectTableToMatchContent(tableElement, expectedRender);
    });

    it('should render with data stream input', () => {
      const data = baseData.slice();
      const stream = new BehaviorSubject<TestData[]>(data);
      component.dataSource = stream;
      fixture.changeDetectorRef.markForCheck();
      fixture.detectChanges();

      const expectedRender = [
        ['Column A', 'Column B', 'Column C'],
        ['a_1', 'b_1', 'c_1'],
        ['a_2', 'b_2', 'c_2'],
        ['a_3', 'b_3', 'c_3'],
      ];
      expectTableToMatchContent(tableElement, expectedRender);

      // Push data to the array and emit the data array on the stream
      data.push({a: 'a_4', b: 'b_4', c: 'c_4'});
      stream.next(data);
      fixture.detectChanges();

      expectedRender.push(['a_4', 'b_4', 'c_4']);
      expectTableToMatchContent(tableElement, expectedRender);

      // Push data to the array but rather than emitting, call renderRows.
      data.push({a: 'a_5', b: 'b_5', c: 'c_5'});
      component.table.renderRows();
      fixture.detectChanges();

      expectedRender.push(['a_5', 'b_5', 'c_5']);
      expectTableToMatchContent(tableElement, expectedRender);

      // Remove a row and expect the change in rows
      data.pop();
      expectedRender.pop();
      stream.next(data);

      expectTableToMatchContent(tableElement, expectedRender);

      // Remove the data input entirely and expect no rows - just header.
      component.dataSource = null;
      fixture.changeDetectorRef.markForCheck();
      fixture.detectChanges();

      expectTableToMatchContent(tableElement, [expectedRender[0]]);

      // Add back the data to verify that it renders rows
      component.dataSource = stream;
      fixture.changeDetectorRef.markForCheck();
      fixture.detectChanges();

      expectTableToMatchContent(tableElement, expectedRender);
    });

    it('should throw an error if the data source is not valid', () => {
      component.dataSource = {invalid: 'dataSource'};
      fixture.changeDetectorRef.markForCheck();

      expect(() => fixture.detectChanges()).toThrowError(getTableUnknownDataSourceError().message);
    });

    it('should render only the header if the data source is undefined', () => {
      component.dataSource = undefined;
      fixture.changeDetectorRef.markForCheck();
      fixture.detectChanges();

      // Expect the table to render just the header, no rows
      expectTableToMatchContent(tableElement, [['Column A', 'Column B', 'Column C']]);
    });
  });

  describe('missing row defs', () => {
    it('should be able to render without a header row def', () => {
      setupTableTestApp(MissingHeaderRowDefCdkTableApp);
      expectTableToMatchContent(tableElement, [
        ['a_1'], // Data rows
        ['a_2'],
        ['a_3'],
        ['Footer A'], // Footer row
      ]);
    });

    it('should be able to render without a data row def', () => {
      setupTableTestApp(MissingRowDefCdkTableApp);
      expectTableToMatchContent(tableElement, [
        ['Column A'], // Header row
        ['Footer A'], // Footer row
      ]);
    });

    it('should be able to render without a footer row def', () => {
      setupTableTestApp(MissingFooterRowDefCdkTableApp);
      expectTableToMatchContent(tableElement, [
        ['Column A'], // Header row
        ['a_1'], // Data rows
        ['a_2'],
        ['a_3'],
      ]);
    });
  });

  it('should render correctly when using native HTML tags', () => {
    const thisFixture = TestBed.createComponent(NativeHtmlTableApp);
    const thisTableElement = thisFixture.nativeElement.querySelector('table');
    thisFixture.detectChanges();

    expectTableToMatchContent(thisTableElement, [
      ['Column A', 'Column B', 'Column C'],
      ['a_1', 'b_1', 'c_1'],
      ['a_2', 'b_2', 'c_2'],
      ['a_3', 'b_3', 'c_3'],
    ]);
  });

  it('defaults to table role in native HTML table', () => {
    const fixture = TestBed.createComponent(NativeHtmlTableApp);
    const tableElement = fixture.nativeElement.querySelector('table');
    fixture.detectChanges();
    expect(tableElement.getAttribute('role')).toBe('table');

    expect(getHeaderRows(tableElement)[0].getAttribute('role')).toBe('row');
    const header = getHeaderRows(tableElement)[0];
    getHeaderCells(header).forEach(cell => {
      expect(cell.getAttribute('role')).toBe('columnheader');
    });

    getRows(tableElement).forEach(row => {
      expect(row.getAttribute('role')).toBe('row');
      getCells(row).forEach(cell => {
        expect(cell.getAttribute('role')).toBe('cell');
      });
    });
  });

  it('should be able to nest tables', () => {
    const thisFixture = TestBed.createComponent(NestedHtmlTableApp);
    thisFixture.detectChanges();
    const outerTable = thisFixture.nativeElement.querySelector('table');
    const innerTable = outerTable.querySelector('table');
    const outerRows = Array.from<HTMLTableRowElement>(outerTable.querySelector('tbody').rows);
    const innerRows = Array.from<HTMLTableRowElement>(innerTable.querySelector('tbody').rows);

    expect(outerTable).toBeTruthy();
    expect(outerRows.map(row => row.cells.length)).toEqual([3, 3, 3]);

    expect(innerTable).toBeTruthy();
    expect(innerRows.map(row => row.cells.length)).toEqual([3, 3, 3]);
  });

  it('should be able to show a message when no data is being displayed in a native table', () => {
    const thisFixture = TestBed.createComponent(NativeHtmlTableApp);
    thisFixture.detectChanges();

    // Assert that the data is inside the tbody specifically.
    const tbody = thisFixture.nativeElement.querySelector('tbody');
    const dataSource = thisFixture.componentInstance.dataSource!;
    const originalData = dataSource.data;

    expect(tbody.querySelector('.cdk-no-data-row')).toBeFalsy();

    dataSource.data = [];
    thisFixture.detectChanges();

    const noDataRow: HTMLElement = tbody.querySelector('.cdk-no-data-row');
    expect(noDataRow).toBeTruthy();
    expect(noDataRow.getAttribute('role')).toBe('row');

    dataSource.data = originalData;
    thisFixture.detectChanges();

    expect(tbody.querySelector('.cdk-no-data-row')).toBeFalsy();
  });

  it('should apply correct roles for native table elements', () => {
    const thisFixture = TestBed.createComponent(NativeHtmlTableApp);
    const thisTableElement: HTMLTableElement = thisFixture.nativeElement.querySelector('table');
    thisFixture.detectChanges();

    const rowGroups = Array.from(thisTableElement.querySelectorAll('thead, tbody, tfoot'));
    expect(rowGroups.length)
      .withContext('Expected table to have a thead, tbody, and tfoot')
      .toBe(3);
    for (const group of rowGroups) {
      expect(group.getAttribute('role'))
        .withContext('Expected thead, tbody, and tfoot to have role="rowgroup"')
        .toBe('rowgroup');
    }
  });

  it('should hide thead/tfoot when there are no header/footer rows', () => {
    const thisFixture = TestBed.createComponent(NativeTableWithNoHeaderOrFooterRows);
    const thisTableElement: HTMLTableElement = thisFixture.nativeElement.querySelector('table');
    thisFixture.detectChanges();

    const rowGroups: HTMLElement[] = Array.from(thisTableElement.querySelectorAll('thead, tfoot'));
    expect(rowGroups.length).withContext('Expected table to have a thead and tfoot').toBe(2);
    for (const group of rowGroups) {
      expect(group.style.display)
        .withContext('Expected thead and tfoot to be `display: none`')
        .toBe('none');
    }
  });

  it('should render cells even if row data is falsy', () => {
    setupTableTestApp(BooleanRowCdkTableApp);
    expectTableToMatchContent(tableElement, [
      [''], // Header row
      ['false'], // Data rows
      ['true'],
      ['false'],
      ['true'],
    ]);
  });

  it('should be able to apply class-friendly css class names for the column cells', () => {
    setupTableTestApp(CrazyColumnNameCdkTableApp);
    // Column was named 'crazy-column-NAME-1!@#$%^-_&*()2'
    const header = getHeaderRows(tableElement)[0];
    expect(getHeaderCells(header)[0].classList).toContain(
      'cdk-column-crazy-column-NAME-1-------_----2',
    );
  });

  it('should not clobber an existing table role', () => {
    setupTableTestApp(CustomRoleCdkTableApp);
    expect(tableElement.getAttribute('role')).toBe('treegrid');

    expect(getHeaderRows(tableElement)[0].getAttribute('role')).toBe('row');
    const header = getHeaderRows(tableElement)[0];
    getHeaderCells(header).forEach(cell => {
      expect(cell.getAttribute('role')).toBe('columnheader');
    });

    getRows(tableElement).forEach(row => {
      expect(row.getAttribute('role')).toBe('row');
      getCells(row).forEach(cell => {
        expect(cell.getAttribute('role')).toBe('gridcell');
      });
    });
  });

  it('should throw an error if two column definitions have the same name', () => {
    expect(() =>
      TestBed.createComponent(DuplicateColumnDefNameCdkTableApp).detectChanges(),
    ).toThrowError(getTableDuplicateColumnNameError('column_a').message);
  });

  it('should throw an error if a column definition is requested but not defined', () => {
    expect(() => TestBed.createComponent(MissingColumnDefCdkTableApp).detectChanges()).toThrowError(
      getTableUnknownColumnError('column_a').message,
    );
  });

  it('should pick up columns that are indirect descendants', () => {
    expect(() =>
      TestBed.createComponent(TableWithIndirectDescendantDefs).detectChanges(),
    ).not.toThrow();
  });

  it('should throw an error if a column definition is requested but not defined after render', async () => {
    const columnDefinitionMissingAfterRenderFixture = TestBed.createComponent(
      MissingColumnDefAfterRenderCdkTableApp,
    );
    columnDefinitionMissingAfterRenderFixture.detectChanges();

    // Wait for the `setTimeout` in the component to add the missing column.
    await new Promise(resolve => setTimeout(resolve));

    expect(() => columnDefinitionMissingAfterRenderFixture.detectChanges()).toThrowError(
      getTableUnknownColumnError('column_a').message,
    );
  });

  it('should throw an error if the row definitions are missing', () => {
    expect(() =>
      TestBed.createComponent(MissingAllRowDefsCdkTableApp).detectChanges(),
    ).toThrowError(getTableMissingRowDefsError().message);
  });

  it('should not throw an error if columns are undefined on initialization', () => {
    setupTableTestApp(UndefinedColumnsCdkTableApp);

    // Header should be empty since there are no columns to display.
    const headerRow = getHeaderRows(tableElement)[0];
    expect(headerRow.textContent).toBe('');

    // Rows should be empty since there are no columns to display.
    const rows = getRows(tableElement);
    expect(rows[0].textContent).toBe('');
    expect(rows[1].textContent).toBe('');
    expect(rows[2].textContent).toBe('');
  });

  it('should be able to dynamically add/remove column definitions', () => {
    setupTableTestApp(DynamicColumnDefinitionsCdkTableApp);

    // Add a new column and expect it to show up in the table
    let columnA = 'columnA';
    component.dynamicColumns.push(columnA);
    fixture.changeDetectorRef.markForCheck();
    fixture.detectChanges();
    expectTableToMatchContent(tableElement, [
      [columnA], // Header row
      [columnA], // Data rows
      [columnA],
      [columnA],
    ]);

    // Add another new column and expect it to show up in the table
    let columnB = 'columnB';
    component.dynamicColumns.push(columnB);
    fixture.changeDetectorRef.markForCheck();
    fixture.detectChanges();
    expectTableToMatchContent(tableElement, [
      [columnA, columnB], // Header row
      [columnA, columnB], // Data rows
      [columnA, columnB],
      [columnA, columnB],
    ]);

    // Remove column A expect only column B to be rendered
    component.dynamicColumns.shift();
    fixture.changeDetectorRef.markForCheck();
    fixture.detectChanges();
    expectTableToMatchContent(tableElement, [
      [columnB], // Header row
      [columnB], // Data rows
      [columnB],
      [columnB],
    ]);
  });

  it('should be able to register column, row, and header row definitions outside content', () => {
    setupTableTestApp(OuterTableApp);

    // The first two columns were defined in the wrapped table component as content children,
    // while the injected columns were provided to the wrapped table from the outer component.
    // A special row was provided with a when predicate that shows the single column with text.
    // The header row was defined by the outer component.
    expectTableToMatchContent(tableElement, [
      ['Content Column A', 'Content Column B', 'Injected Column A', 'Injected Column B'],
      ['injected row with when predicate'],
      ['a_2', 'b_2', 'a_2', 'b_2'],
      ['a_3', 'b_3', 'a_3', 'b_3'],
    ]);
  });

  it('should be able to register a no data row defined outside the table', () => {
    setupTableTestApp(OuterTableApp);

    fixture.componentInstance.dataSource.data = [];
    fixture.detectChanges();

    expect(tableElement.querySelector('.cdk-no-data-row')).toBeTruthy();
  });

  describe('using when predicate', () => {
    it('should be able to display different row templates based on the row data', () => {
      setupTableTestApp(WhenRowCdkTableApp);
      let data = component.dataSource.data;
      expectTableToMatchContent(tableElement, [
        ['Column A', 'Column B', 'Column C'],
        [data[0].a, data[0].b, data[0].c],
        ['index_1_special_row'],
        ['c3_special_row'],
        [data[3].a, data[3].b, data[3].c],
      ]);
    });

    it('should replace only the row whose row definition changed', () => {
      setupTableTestApp(WhenRowChangeDetectionCdkTableApp);
      const initialRows = getRows(tableElement);

      initialRows.forEach(row => expect(row.classList).toContain('default-row'));

      component.showAlternate = true;
      component.table.renderRows();
      fixture.detectChanges();

      const updatedRows = getRows(tableElement);
      expect(updatedRows[0]).toBe(initialRows[0]);
      expect(updatedRows[1]).not.toBe(initialRows[1]);
      expect(updatedRows[2]).toBe(initialRows[2]);
      expect(updatedRows[0].classList).toContain('default-row');
      expect(updatedRows[1].classList).toContain('alternate-row');
      expect(updatedRows[2].classList).toContain('default-row');
    });

    it('should error if there is row data that does not have a matching row template', async () => {
      // The error is thrown inside a subscription so RxJS reports it asynchronously.
      await jasmine.spyOnGlobalErrorsAsync(async globalErrorSpy => {
        const whenRowWithoutDefaultFixture = TestBed.createComponent(
          WhenRowWithoutDefaultCdkTableApp,
        );
        const data = whenRowWithoutDefaultFixture.componentInstance.dataSource.data;
        whenRowWithoutDefaultFixture.detectChanges();
        await new Promise(resolve => setTimeout(resolve));

        expect(globalErrorSpy).toHaveBeenCalledWith(
          new Error(getTableMissingMatchingRowDefError(data[0]).message),
        );
      });
    });

    it('should fail when multiple rows match data without multiTemplateDataRows', () => {
      let whenFixture = TestBed.createComponent(WhenRowMultipleDefaultsCdkTableApp);
      expect(() => {
        whenFixture.detectChanges();
      }).toThrowError(getTableMultipleDefaultRowDefsError().message);
    });

    describe('with multiTemplateDataRows', () => {
      it('should be able to render multiple rows per data object', () => {
        setupTableTestApp(WhenRowCdkTableApp);
        component.multiTemplateDataRows = true;
        fixture.changeDetectorRef.markForCheck();
        fixture.detectChanges();

        const data = component.dataSource.data;
        expectTableToMatchContent(tableElement, [
          ['Column A', 'Column B', 'Column C'],
          [data[0].a, data[0].b, data[0].c],
          [data[1].a, data[1].b, data[1].c],
          ['index_1_special_row'],
          [data[2].a, data[2].b, data[2].c],
          ['c3_special_row'],
          [data[3].a, data[3].b, data[3].c],
        ]);
      });

      it('should have the correct data and row indicies', () => {
        setupTableTestApp(WhenRowCdkTableApp);
        component.multiTemplateDataRows = true;
        fixture.changeDetectorRef.markForCheck();
        component.showIndexColumns();
        fixture.detectChanges();

        expectTableToMatchContent(tableElement, [
          ['Index', 'Data Index', 'Render Index'],
          ['', '0', '0'],
          ['', '1', '1'],
          ['', '1', '2'],
          ['', '2', '3'],
          ['', '2', '4'],
          ['', '3', '5'],
        ]);
      });

      it(
        'should have the correct data and row indicies when data contains multiple instances of ' +
          'the same object instance',
        () => {
          setupTableTestApp(WhenRowCdkTableApp);
          component.multiTemplateDataRows = true;
          fixture.changeDetectorRef.markForCheck();
          component.showIndexColumns();

          const obj = {value: true};
          component.dataSource.data = [obj, obj, obj, obj];
          fixture.detectChanges();

          expectTableToMatchContent(tableElement, [
            ['Index', 'Data Index', 'Render Index'],
            ['', '0', '0'],
            ['', '1', '1'],
            ['', '1', '2'],
            ['', '2', '3'],
            ['', '3', '4'],
          ]);

          // Push unique data on the front and add another obj to the array
          component.dataSource.data = [{value: false}, obj, obj, obj, obj, obj];
          fixture.detectChanges();

          expectTableToMatchContent(tableElement, [
            ['Index', 'Data Index', 'Render Index'],
            ['', '0', '0'],
            ['', '1', '1'],
            ['', '1', '2'],
            ['', '2', '3'],
            ['', '3', '4'],
            ['', '4', '5'],
            ['', '5', '6'],
          ]);
        },
      );

      it('should not throw when multiTemplateDataRows is coerced from a static value', () => {
        expect(() => {
          setupTableTestApp(CoercedMultiTemplateDataRows);
          fixture.detectChanges();
        }).not.toThrow();
      });
    });
  });

  describe('with sticky positioning', () => {
    interface PositionDirections {
      [key: string]: string | undefined;
      top?: string;
      bottom?: string;
      left?: string;
      right?: string;
    }

    function expectNoStickyStyles(elements: any[]) {
      elements.forEach(element => {
        expect(element.classList.contains('cdk-table-sticky')).toBe(false);
        expectStickyBorderClass(element);
        expect(element.style.position).toBe('');
        expect(element.style.zIndex || '0').toBe('0');
        ['top', 'bottom', 'left', 'right'].forEach(d => {
          expect(element.style[d] || 'unset')
            .withContext(`Expected ${d} to be unset`)
            .toBe('unset');
        });
      });
    }

    function expectStickyStyles(element: any, zIndex: string, directions: PositionDirections = {}) {
      expect(element.style.position).toContain('sticky');
      expect(element.style.zIndex).withContext(`Expected zIndex to be ${zIndex}`).toBe(zIndex);

      ['top', 'bottom', 'left', 'right'].forEach(d => {
        const directionValue = directions[d];

        if (!directionValue) {
          // If no expected position for this direction, must either be unset or empty string
          // If no expected position for this direction, must either be unset or empty string
          expect(element.style[d] || 'unset')
            .withContext(`Expected ${d} to be unset`)
            .toBe('unset');
          return;
        }

        const expectationMessage = `Expected direction ${d} to be ${directionValue}`;

        // If the direction contains `px`, we parse the number to be able to avoid deviations
        // caused by individual browsers.
        if (directionValue.includes('px')) {
          expect(Math.round(parseInt(element.style[d])))
            .withContext(expectationMessage)
            .toBe(Math.round(parseInt(directionValue)));
        } else {
          expect(element.style[d]).withContext(expectationMessage).toBe(directionValue);
        }
      });
    }

    function expectStickyBorderClass(element: any, directions: {[key: string]: boolean} = {}) {
      ['top', 'bottom', 'left', 'right'].forEach(d => {
        const stickyClass = `cdk-table-sticky-border-elem-${d}`;

        if (directions[d]) {
          expect(element.classList).toContain(stickyClass);
        } else {
          expect(element.classList).not.toContain(stickyClass);
        }
      });
    }

    describe('on "display: flex" table style', () => {
      let dataRows: HTMLElement[];
      let headerRows: HTMLElement[];
      let footerRows: HTMLElement[];

      beforeEach(() => {
        setupTableTestApp(StickyFlexLayoutCdkTableApp);

        headerRows = getHeaderRows(tableElement);
        footerRows = getFooterRows(tableElement);
        dataRows = getRows(tableElement);
      });

      it('should stick and unstick headers in flex layout', async () => {
        component.stickyHeaders = ['header-1', 'header-3'];
        fixture.changeDetectorRef.markForCheck();
        fixture.detectChanges();
        await new Promise(r => setTimeout(r));

        expectStickyStyles(headerRows[0], '100', {top: '0px'});
        expectStickyBorderClass(headerRows[0]);
        expectNoStickyStyles([headerRows[1]]);
        expectStickyStyles(headerRows[2], '100', {
          top: headerRows[0].getBoundingClientRect().height + 'px',
        });
        expectStickyBorderClass(headerRows[2], {top: true});
        expect(component.mostRecentStickyHeaderRowsUpdate).toEqual({
          sizes: [
            headerRows[0].getBoundingClientRect().height,
            undefined,
            headerRows[2].getBoundingClientRect().height,
          ],
          offsets: [0, undefined, headerRows[0].getBoundingClientRect().height],
          elements: [[headerRows[0]], undefined, [headerRows[2]]],
        });
        expect(component.mostRecentStickyFooterRowsUpdate).toEqual({
          sizes: [],
          offsets: [],
          elements: [],
        });
        expect(component.mostRecentStickyColumnsUpdate).toEqual({sizes: []});
        expect(component.mostRecentStickyEndColumnsUpdate).toEqual({sizes: []});

        component.stickyHeaders = [];
        fixture.changeDetectorRef.markForCheck();
        fixture.detectChanges();
        await new Promise(r => setTimeout(r));
        expectNoStickyStyles(headerRows);
        expect(component.mostRecentStickyHeaderRowsUpdate).toEqual({
          sizes: [],
          offsets: [],
          elements: [],
        });
        expect(component.mostRecentStickyFooterRowsUpdate).toEqual({
          sizes: [],
          offsets: [],
          elements: [],
        });
        expect(component.mostRecentStickyColumnsUpdate).toEqual({sizes: []});
        expect(component.mostRecentStickyEndColumnsUpdate).toEqual({sizes: []});
      });

      it('should stick and unstick footers in flex layout', async () => {
        component.stickyFooters = ['footer-1', 'footer-3'];
        fixture.changeDetectorRef.markForCheck();
        fixture.detectChanges();
        await new Promise(r => setTimeout(r));

        expectStickyStyles(footerRows[0], '10', {
          bottom: footerRows[1].getBoundingClientRect().height + 'px',
        });
        expectStickyBorderClass(footerRows[0], {bottom: true});
        expectNoStickyStyles([footerRows[1]]);
        expectStickyStyles(footerRows[2], '10', {bottom: '0px'});
        expectStickyBorderClass(footerRows[2]);
        expect(component.mostRecentStickyHeaderRowsUpdate).toEqual({
          sizes: [],
          offsets: [],
          elements: [],
        });
        expect(component.mostRecentStickyFooterRowsUpdate).toEqual({
          sizes: [
            footerRows[2].getBoundingClientRect().height,
            undefined,
            footerRows[0].getBoundingClientRect().height,
          ],
          offsets: [0, undefined, footerRows[0].getBoundingClientRect().height],
          elements: [[footerRows[2]], undefined, [footerRows[0]]],
        });
        expect(component.mostRecentStickyColumnsUpdate).toEqual({sizes: []});
        expect(component.mostRecentStickyEndColumnsUpdate).toEqual({sizes: []});

        component.stickyFooters = [];
        fixture.changeDetectorRef.markForCheck();
        fixture.detectChanges();
        await new Promise(r => setTimeout(r));
        expectNoStickyStyles(footerRows);
        expect(component.mostRecentStickyHeaderRowsUpdate).toEqual({
          sizes: [],
          offsets: [],
          elements: [],
        });
        expect(component.mostRecentStickyFooterRowsUpdate).toEqual({
          sizes: [],
          offsets: [],
          elements: [],
        });
        expect(component.mostRecentStickyColumnsUpdate).toEqual({sizes: []});
        expect(component.mostRecentStickyEndColumnsUpdate).toEqual({sizes: []});
      });

      it('should stick the correct footer row', async () => {
        component.stickyFooters = ['footer-3'];
        fixture.changeDetectorRef.markForCheck();
        fixture.detectChanges();
        await new Promise(r => setTimeout(r));

        expectStickyStyles(footerRows[2], '10', {bottom: '0px'});
        expectStickyBorderClass(footerRows[2], {bottom: true});
        expectNoStickyStyles([footerRows[0], footerRows[1]]);
      });

      it('should stick and unstick left columns in flex layout', async () => {
        component.stickyStartColumns = ['column-1', 'column-3'];
        fixture.changeDetectorRef.markForCheck();
        fixture.detectChanges();
        await new Promise(r => setTimeout(r));

        headerRows.forEach(row => {
          let cells = getHeaderCells(row);
          expectStickyStyles(cells[0], '1', {left: '0px'});
          expectStickyBorderClass(cells[0]);
          expectStickyStyles(cells[2], '1', {left: '20px'});
          expectStickyBorderClass(cells[2], {left: true});
          expectNoStickyStyles([cells[1], cells[3], cells[4], cells[5]]);
        });
        dataRows.forEach(row => {
          let cells = getCells(row);
          expectStickyStyles(cells[0], '1', {left: '0px'});
          expectStickyBorderClass(cells[0]);
          expectStickyStyles(cells[2], '1', {left: '20px'});
          expectStickyBorderClass(cells[2], {left: true});
          expectNoStickyStyles([cells[1], cells[3], cells[4], cells[5]]);
        });
        footerRows.forEach(row => {
          let cells = getFooterCells(row);
          expectStickyStyles(cells[0], '1', {left: '0px'});
          expectStickyBorderClass(cells[0]);
          expectStickyStyles(cells[2], '1', {left: '20px'});
          expectStickyBorderClass(cells[2], {left: true});
          expectNoStickyStyles([cells[1], cells[3], cells[4], cells[5]]);
        });
        expect(component.mostRecentStickyHeaderRowsUpdate).toEqual({
          sizes: [],
          offsets: [],
          elements: [],
        });
        expect(component.mostRecentStickyFooterRowsUpdate).toEqual({
          sizes: [],
          offsets: [],
          elements: [],
        });
        expect(component.mostRecentStickyColumnsUpdate).toEqual({
          sizes: [
            getCells(dataRows[0])[0].getBoundingClientRect().width,
            null,
            getCells(dataRows[0])[2].getBoundingClientRect().width,
          ],
        });
        expect(component.mostRecentStickyEndColumnsUpdate).toEqual({sizes: []});

        component.stickyStartColumns = [];
        fixture.changeDetectorRef.markForCheck();
        fixture.detectChanges();
        await new Promise(r => setTimeout(r));
        headerRows.forEach(row => expectNoStickyStyles(getHeaderCells(row)));
        dataRows.forEach(row => expectNoStickyStyles(getCells(row)));
        footerRows.forEach(row => expectNoStickyStyles(getFooterCells(row)));
        expect(component.mostRecentStickyHeaderRowsUpdate).toEqual({
          sizes: [],
          offsets: [],
          elements: [],
        });
        expect(component.mostRecentStickyFooterRowsUpdate).toEqual({
          sizes: [],
          offsets: [],
          elements: [],
        });
        expect(component.mostRecentStickyColumnsUpdate).toEqual({sizes: []});
        expect(component.mostRecentStickyEndColumnsUpdate).toEqual({sizes: []});
      });

      it('should stick and unstick right columns in flex layout', async () => {
        component.stickyEndColumns = ['column-4', 'column-6'];
        fixture.changeDetectorRef.markForCheck();
        fixture.detectChanges();
        await new Promise(r => setTimeout(r));

        headerRows.forEach(row => {
          let cells = getHeaderCells(row);
          expectStickyStyles(cells[5], '1', {right: '0px'});
          expectStickyBorderClass(cells[5]);
          expectStickyStyles(cells[3], '1', {right: '20px'});
          expectStickyBorderClass(cells[3], {right: true});
          expectNoStickyStyles([cells[0], cells[1], cells[2], cells[4]]);
        });
        dataRows.forEach(row => {
          let cells = getCells(row);
          expectStickyStyles(cells[5], '1', {right: '0px'});
          expectStickyBorderClass(cells[5]);
          expectStickyStyles(cells[3], '1', {right: '20px'});
          expectStickyBorderClass(cells[3], {right: true});
          expectNoStickyStyles([cells[0], cells[1], cells[2], cells[4]]);
        });
        footerRows.forEach(row => {
          let cells = getFooterCells(row);
          expectStickyStyles(cells[5], '1', {right: '0px'});
          expectStickyBorderClass(cells[5]);
          expectStickyStyles(cells[3], '1', {right: '20px'});
          expectStickyBorderClass(cells[3], {right: true});
          expectNoStickyStyles([cells[0], cells[1], cells[2], cells[4]]);
        });
        expect(component.mostRecentStickyHeaderRowsUpdate).toEqual({
          sizes: [],
          offsets: [],
          elements: [],
        });
        expect(component.mostRecentStickyFooterRowsUpdate).toEqual({
          sizes: [],
          offsets: [],
          elements: [],
        });
        expect(component.mostRecentStickyColumnsUpdate).toEqual({sizes: []});
        expect(component.mostRecentStickyEndColumnsUpdate).toEqual({
          sizes: [
            getCells(dataRows[0])[5].getBoundingClientRect().width,
            null,
            getCells(dataRows[0])[3].getBoundingClientRect().width,
          ],
        });

        component.stickyEndColumns = [];
        fixture.changeDetectorRef.markForCheck();
        fixture.detectChanges();
        await new Promise(r => setTimeout(r));
        headerRows.forEach(row => expectNoStickyStyles(getHeaderCells(row)));
        dataRows.forEach(row => expectNoStickyStyles(getCells(row)));
        footerRows.forEach(row => expectNoStickyStyles(getFooterCells(row)));
        expect(component.mostRecentStickyHeaderRowsUpdate).toEqual({
          sizes: [],
          offsets: [],
          elements: [],
        });
        expect(component.mostRecentStickyFooterRowsUpdate).toEqual({
          sizes: [],
          offsets: [],
          elements: [],
        });
        expect(component.mostRecentStickyColumnsUpdate).toEqual({sizes: []});
        expect(component.mostRecentStickyEndColumnsUpdate).toEqual({sizes: []});
      });

      it('should reverse directions for sticky columns in rtl', async () => {
        component.dir = 'rtl';
        component.stickyStartColumns = ['column-1', 'column-2'];
        component.stickyEndColumns = ['column-5', 'column-6'];
        fixture.changeDetectorRef.markForCheck();
        fixture.detectChanges();
        await new Promise(r => setTimeout(r));

        const firstColumnWidth = getHeaderCells(headerRows[0])[0].getBoundingClientRect().width;
        const lastColumnWidth = getHeaderCells(headerRows[0])[5].getBoundingClientRect().width;

        let headerCells = getHeaderCells(headerRows[0]);
        expectStickyStyles(headerCells[0], '1', {right: '0px'});
        expectStickyBorderClass(headerCells[0]);
        expectStickyStyles(headerCells[1], '1', {right: `${firstColumnWidth}px`});
        expectStickyBorderClass(headerCells[1], {right: true});
        expectStickyStyles(headerCells[4], '1', {left: `${lastColumnWidth}px`});
        expectStickyBorderClass(headerCells[4], {left: true});
        expectStickyStyles(headerCells[5], '1', {left: '0px'});
        expectStickyBorderClass(headerCells[5]);

        dataRows.forEach(row => {
          let cells = getCells(row);
          expectStickyStyles(cells[0], '1', {right: '0px'});
          expectStickyBorderClass(cells[0]);
          expectStickyStyles(cells[1], '1', {right: `${firstColumnWidth}px`});
          expectStickyBorderClass(cells[1], {right: true});
          expectStickyStyles(cells[4], '1', {left: `${lastColumnWidth}px`});
          expectStickyBorderClass(cells[4], {left: true});
          expectStickyStyles(cells[5], '1', {left: '0px'});
          expectStickyBorderClass(cells[5]);
        });

        let footerCells = getFooterCells(footerRows[0]);
        expectStickyStyles(footerCells[0], '1', {right: '0px'});
        expectStickyBorderClass(footerCells[0]);
        expectStickyStyles(footerCells[1], '1', {right: `${firstColumnWidth}px`});
        expectStickyBorderClass(footerCells[1], {right: true});
        expectStickyStyles(footerCells[4], '1', {left: `${lastColumnWidth}px`});
        expectStickyBorderClass(footerCells[4], {left: true});
        expectStickyStyles(footerCells[5], '1', {left: '0px'});
        expectStickyBorderClass(footerCells[5]);
      });

      it('should stick and unstick combination of sticky header, footer, and columns in flex layout', async () => {
        component.stickyHeaders = ['header-1'];
        component.stickyFooters = ['footer-3'];
        component.stickyStartColumns = ['column-1'];
        component.stickyEndColumns = ['column-6'];
        fixture.changeDetectorRef.markForCheck();
        fixture.detectChanges();
        await new Promise(r => setTimeout(r));

        let headerCells = getHeaderCells(headerRows[0]);
        expectStickyStyles(headerRows[0], '100', {top: '0px'});
        expectStickyBorderClass(headerRows[0], {top: true});
        expectStickyStyles(headerCells[0], '1', {left: '0px'});
        expectStickyBorderClass(headerCells[0], {left: true});
        expectStickyStyles(headerCells[5], '1', {right: '0px'});
        expectStickyBorderClass(headerCells[5], {right: true});
        expectNoStickyStyles([headerCells[1], headerCells[2], headerCells[3], headerCells[4]]);
        expectNoStickyStyles([headerRows[1], headerRows[2]]);

        dataRows.forEach(row => {
          let cells = getCells(row);
          expectStickyStyles(cells[0], '1', {left: '0px'});
          expectStickyBorderClass(cells[0], {left: true});
          expectStickyStyles(cells[5], '1', {right: '0px'});
          expectStickyBorderClass(cells[5], {right: true});
          expectNoStickyStyles([cells[1], cells[2], cells[3], cells[4]]);
        });

        let footerCells = getFooterCells(footerRows[0]);
        expectStickyStyles(footerRows[2], '10', {bottom: '0px'});
        expectStickyBorderClass(footerRows[2], {bottom: true});
        expectStickyStyles(footerCells[0], '1', {left: '0px'});
        expectStickyBorderClass(footerCells[0], {left: true});
        expectStickyStyles(footerCells[5], '1', {right: '0px'});
        expectStickyBorderClass(footerCells[5], {right: true});
        expectNoStickyStyles([footerCells[1], footerCells[2], footerCells[3], footerCells[4]]);
        expectNoStickyStyles([footerRows[0], footerRows[1]]);

        expect(component.mostRecentStickyHeaderRowsUpdate).toEqual({
          sizes: [headerRows[0].getBoundingClientRect().height],
          offsets: [0],
          elements: [[headerRows[0]]],
        });
        expect(component.mostRecentStickyFooterRowsUpdate).toEqual({
          sizes: [footerRows[2].getBoundingClientRect().height],
          offsets: [0],
          elements: [[footerRows[2]]],
        });
        expect(component.mostRecentStickyColumnsUpdate).toEqual({
          sizes: [getCells(dataRows[0])[0].getBoundingClientRect().width],
        });
        expect(component.mostRecentStickyEndColumnsUpdate).toEqual({
          sizes: [getCells(dataRows[0])[5].getBoundingClientRect().width],
        });

        component.stickyHeaders = [];
        component.stickyFooters = [];
        component.stickyStartColumns = [];
        component.stickyEndColumns = [];
        fixture.changeDetectorRef.markForCheck();
        fixture.detectChanges();
        await new Promise(r => setTimeout(r));

        headerRows.forEach(row => expectNoStickyStyles([row, ...getHeaderCells(row)]));
        dataRows.forEach(row => expectNoStickyStyles([row, ...getCells(row)]));
        footerRows.forEach(row => expectNoStickyStyles([row, ...getFooterCells(row)]));

        expect(component.mostRecentStickyHeaderRowsUpdate).toEqual({
          sizes: [],
          offsets: [],
          elements: [],
        });
        expect(component.mostRecentStickyFooterRowsUpdate).toEqual({
          sizes: [],
          offsets: [],
          elements: [],
        });
        expect(component.mostRecentStickyColumnsUpdate).toEqual({sizes: []});
        expect(component.mostRecentStickyEndColumnsUpdate).toEqual({sizes: []});
      });
    });

    describe('on native table layout', () => {
      let dataRows: HTMLElement[];
      let headerRows: HTMLElement[];
      let footerRows: HTMLElement[];

      beforeEach(() => {
        setupTableTestApp(StickyNativeLayoutCdkTableApp);

        headerRows = getHeaderRows(tableElement);
        footerRows = getFooterRows(tableElement);
        dataRows = getRows(tableElement);
      });

      it('should stick and unstick headers in native layout', async () => {
        component.stickyHeaders = ['header-1', 'header-3'];
        fixture.changeDetectorRef.markForCheck();
        fixture.detectChanges();
        await new Promise(r => setTimeout(r));

        getHeaderCells(headerRows[0]).forEach(cell => {
          expectStickyStyles(cell, '100', {top: '0px'});
          expectStickyBorderClass(cell);
        });
        const firstHeaderHeight = headerRows[0].getBoundingClientRect().height;
        getHeaderCells(headerRows[2]).forEach(cell => {
          expectStickyStyles(cell, '100', {top: firstHeaderHeight + 'px'});
          expectStickyBorderClass(cell, {top: true});
        });
        expectNoStickyStyles(getHeaderCells(headerRows[1]));
        expectNoStickyStyles(headerRows); // No sticky styles on rows for native table
        expect(component.mostRecentStickyHeaderRowsUpdate).toEqual({
          sizes: [
            headerRows[0].getBoundingClientRect().height,
            undefined,
            headerRows[2].getBoundingClientRect().height,
          ],
          offsets: [0, undefined, headerRows[0].getBoundingClientRect().height],
          elements: [getHeaderCells(headerRows[0]), undefined, getHeaderCells(headerRows[2])],
        });
        expect(component.mostRecentStickyFooterRowsUpdate).toEqual({
          sizes: [],
          offsets: [],
          elements: [],
        });
        expect(component.mostRecentStickyColumnsUpdate).toEqual({sizes: []});
        expect(component.mostRecentStickyEndColumnsUpdate).toEqual({sizes: []});

        component.stickyHeaders = [];
        fixture.changeDetectorRef.markForCheck();
        fixture.detectChanges();
        await new Promise(r => setTimeout(r));
        expectNoStickyStyles(headerRows); // No sticky styles on rows for native table
        headerRows.forEach(row => expectNoStickyStyles(getHeaderCells(row)));
        expect(component.mostRecentStickyHeaderRowsUpdate).toEqual({
          sizes: [],
          offsets: [],
          elements: [],
        });
        expect(component.mostRecentStickyFooterRowsUpdate).toEqual({
          sizes: [],
          offsets: [],
          elements: [],
        });
        expect(component.mostRecentStickyColumnsUpdate).toEqual({sizes: []});
        expect(component.mostRecentStickyEndColumnsUpdate).toEqual({sizes: []});
      });

      it('should stick and unstick footers in native layout', async () => {
        component.stickyFooters = ['footer-1', 'footer-3'];
        fixture.changeDetectorRef.markForCheck();
        fixture.detectChanges();
        await new Promise(r => setTimeout(r));

        getFooterCells(footerRows[2]).forEach(cell => {
          expectStickyStyles(cell, '10', {bottom: '0px'});
          expectStickyBorderClass(cell);
        });
        const thirdFooterHeight = footerRows[2].getBoundingClientRect().height;
        getFooterCells(footerRows[0]).forEach(cell => {
          expectStickyStyles(cell, '10', {bottom: thirdFooterHeight + 'px'});
          expectStickyBorderClass(cell, {bottom: true});
        });
        expectNoStickyStyles(getFooterCells(footerRows[1]));
        expectNoStickyStyles(footerRows); // No sticky styles on rows for native table
        expect(component.mostRecentStickyHeaderRowsUpdate).toEqual({
          sizes: [],
          offsets: [],
          elements: [],
        });
        expect(component.mostRecentStickyFooterRowsUpdate).toEqual({
          sizes: [
            footerRows[2].getBoundingClientRect().height,
            undefined,
            footerRows[0].getBoundingClientRect().height,
          ],
          offsets: [0, undefined, footerRows[2].getBoundingClientRect().height],
          elements: [getFooterCells(footerRows[2]), undefined, getFooterCells(footerRows[0])],
        });
        expect(component.mostRecentStickyColumnsUpdate).toEqual({sizes: []});
        expect(component.mostRecentStickyEndColumnsUpdate).toEqual({sizes: []});

        component.stickyFooters = [];
        fixture.changeDetectorRef.markForCheck();
        fixture.detectChanges();
        await new Promise(r => setTimeout(r));
        expectNoStickyStyles(footerRows); // No sticky styles on rows for native table
        footerRows.forEach(row => expectNoStickyStyles(getFooterCells(row)));
        expect(component.mostRecentStickyHeaderRowsUpdate).toEqual({
          sizes: [],
          offsets: [],
          elements: [],
        });
        expect(component.mostRecentStickyFooterRowsUpdate).toEqual({
          sizes: [],
          offsets: [],
          elements: [],
        });
        expect(component.mostRecentStickyColumnsUpdate).toEqual({sizes: []});
        expect(component.mostRecentStickyEndColumnsUpdate).toEqual({sizes: []});
      });

      it('should stick tfoot when all rows are stuck', async () => {
        const tfoot = tableElement.querySelector('tfoot');
        component.stickyFooters = ['footer-1'];
        fixture.changeDetectorRef.markForCheck();
        fixture.detectChanges();
        await new Promise(r => setTimeout(r));
        expectNoStickyStyles([tfoot]);

        component.stickyFooters = ['footer-1', 'footer-2', 'footer-3'];
        fixture.changeDetectorRef.markForCheck();
        fixture.detectChanges();
        await new Promise(r => setTimeout(r));
        expectStickyStyles(tfoot, '10', {bottom: '0px'});
        expectStickyBorderClass(tfoot);

        component.stickyFooters = ['footer-1', 'footer-2'];
        fixture.changeDetectorRef.markForCheck();
        fixture.detectChanges();
        await new Promise(r => setTimeout(r));
        expectNoStickyStyles([tfoot]);
      });

      it('should stick and unstick left columns in native layout', async () => {
        component.stickyStartColumns = ['column-1', 'column-3'];
        fixture.changeDetectorRef.markForCheck();
        fixture.detectChanges();
        await new Promise(r => setTimeout(r));

        headerRows.forEach(row => {
          let cells = getHeaderCells(row);
          expectStickyStyles(cells[0], '1', {left: '0px'});
          expectStickyBorderClass(cells[0]);
          expectStickyStyles(cells[2], '1', {left: '20px'});
          expectStickyBorderClass(cells[2], {left: true});
          expectNoStickyStyles([cells[1], cells[3], cells[4], cells[5]]);
        });
        dataRows.forEach(row => {
          let cells = getCells(row);
          expectStickyStyles(cells[0], '1', {left: '0px'});
          expectStickyBorderClass(cells[0]);
          expectStickyStyles(cells[2], '1', {left: '20px'});
          expectStickyBorderClass(cells[2], {left: true});
          expectNoStickyStyles([cells[1], cells[3], cells[4], cells[5]]);
        });
        footerRows.forEach(row => {
          let cells = getFooterCells(row);
          expectStickyStyles(cells[0], '1', {left: '0px'});
          expectStickyBorderClass(cells[0]);
          expectStickyStyles(cells[2], '1', {left: '20px'});
          expectStickyBorderClass(cells[2], {left: true});
          expectNoStickyStyles([cells[1], cells[3], cells[4], cells[5]]);
        });
        expect(component.mostRecentStickyHeaderRowsUpdate).toEqual({
          sizes: [],
          offsets: [],
          elements: [],
        });
        expect(component.mostRecentStickyFooterRowsUpdate).toEqual({
          sizes: [],
          offsets: [],
          elements: [],
        });
        expect(component.mostRecentStickyColumnsUpdate).toEqual({
          sizes: [
            getCells(dataRows[0])[0].getBoundingClientRect().width,
            null,
            getCells(dataRows[0])[2].getBoundingClientRect().width,
          ],
        });
        expect(component.mostRecentStickyEndColumnsUpdate).toEqual({sizes: []});

        component.stickyStartColumns = [];
        fixture.changeDetectorRef.markForCheck();
        fixture.detectChanges();
        await new Promise(r => setTimeout(r));
        headerRows.forEach(row => expectNoStickyStyles(getHeaderCells(row)));
        dataRows.forEach(row => expectNoStickyStyles(getCells(row)));
        footerRows.forEach(row => expectNoStickyStyles(getFooterCells(row)));
        expect(component.mostRecentStickyHeaderRowsUpdate).toEqual({
          sizes: [],
          offsets: [],
          elements: [],
        });
        expect(component.mostRecentStickyFooterRowsUpdate).toEqual({
          sizes: [],
          offsets: [],
          elements: [],
        });
        expect(component.mostRecentStickyColumnsUpdate).toEqual({sizes: []});
        expect(component.mostRecentStickyEndColumnsUpdate).toEqual({sizes: []});
      });

      it('should stick and unstick right columns in native layout', async () => {
        component.stickyEndColumns = ['column-4', 'column-6'];
        fixture.changeDetectorRef.markForCheck();
        fixture.detectChanges();
        await new Promise(r => setTimeout(r));

        headerRows.forEach(row => {
          let cells = getHeaderCells(row);
          expectStickyStyles(cells[5], '1', {right: '0px'});
          expectStickyBorderClass(cells[5]);
          expectStickyStyles(cells[3], '1', {right: '20px'});
          expectStickyBorderClass(cells[3], {right: true});
          expectNoStickyStyles([cells[0], cells[1], cells[2], cells[4]]);
        });
        dataRows.forEach(row => {
          let cells = getCells(row);
          expectStickyStyles(cells[5], '1', {right: '0px'});
          expectStickyBorderClass(cells[5]);
          expectStickyStyles(cells[3], '1', {right: '20px'});
          expectStickyBorderClass(cells[3], {right: true});
          expectNoStickyStyles([cells[0], cells[1], cells[2], cells[4]]);
        });
        footerRows.forEach(row => {
          let cells = getFooterCells(row);
          expectStickyStyles(cells[5], '1', {right: '0px'});
          expectStickyBorderClass(cells[5]);
          expectStickyStyles(cells[3], '1', {right: '20px'});
          expectStickyBorderClass(cells[3], {right: true});
          expectNoStickyStyles([cells[0], cells[1], cells[2], cells[4]]);
        });
        expect(component.mostRecentStickyHeaderRowsUpdate).toEqual({
          sizes: [],
          offsets: [],
          elements: [],
        });
        expect(component.mostRecentStickyFooterRowsUpdate).toEqual({
          sizes: [],
          offsets: [],
          elements: [],
        });
        expect(component.mostRecentStickyColumnsUpdate).toEqual({sizes: []});
        expect(component.mostRecentStickyEndColumnsUpdate).toEqual({
          sizes: [
            getCells(dataRows[0])[5].getBoundingClientRect().width,
            null,
            getCells(dataRows[0])[3].getBoundingClientRect().width,
          ],
        });

        component.stickyEndColumns = [];
        fixture.changeDetectorRef.markForCheck();
        fixture.detectChanges();
        await new Promise(r => setTimeout(r));
        headerRows.forEach(row => expectNoStickyStyles(getHeaderCells(row)));
        dataRows.forEach(row => expectNoStickyStyles(getCells(row)));
        footerRows.forEach(row => expectNoStickyStyles(getFooterCells(row)));
        expect(component.mostRecentStickyHeaderRowsUpdate).toEqual({
          sizes: [],
          offsets: [],
          elements: [],
        });
        expect(component.mostRecentStickyFooterRowsUpdate).toEqual({
          sizes: [],
          offsets: [],
          elements: [],
        });
        expect(component.mostRecentStickyColumnsUpdate).toEqual({sizes: []});
        expect(component.mostRecentStickyEndColumnsUpdate).toEqual({sizes: []});
      });

      it('should stick and unstick combination of sticky header, footer, and columns in native layout', async () => {
        component.stickyHeaders = ['header-1'];
        component.stickyFooters = ['footer-3'];
        component.stickyStartColumns = ['column-1'];
        component.stickyEndColumns = ['column-6'];
        fixture.changeDetectorRef.markForCheck();
        fixture.detectChanges();
        await new Promise(r => setTimeout(r));

        const headerCells = getHeaderCells(headerRows[0]);
        expectStickyStyles(headerCells[0], '101', {top: '0px', left: '0px'});
        expectStickyBorderClass(headerCells[0], {top: true, left: true});
        expectStickyStyles(headerCells[1], '100', {top: '0px'});
        expectStickyBorderClass(headerCells[1], {top: true});
        expectStickyStyles(headerCells[2], '100', {top: '0px'});
        expectStickyBorderClass(headerCells[2], {top: true});
        expectStickyStyles(headerCells[3], '100', {top: '0px'});
        expectStickyBorderClass(headerCells[3], {top: true});
        expectStickyStyles(headerCells[4], '100', {top: '0px'});
        expectStickyBorderClass(headerCells[4], {top: true});
        expectStickyStyles(headerCells[5], '101', {top: '0px', right: '0px'});
        expectStickyBorderClass(headerCells[5], {top: true, right: true});
        expectNoStickyStyles(headerRows);

        dataRows.forEach(row => {
          let cells = getCells(row);
          expectStickyStyles(cells[0], '1', {left: '0px'});
          expectStickyBorderClass(cells[0], {left: true});
          expectStickyStyles(cells[5], '1', {right: '0px'});
          expectStickyBorderClass(cells[5], {right: true});
          expectNoStickyStyles([cells[1], cells[2], cells[3], cells[4]]);
        });

        const footerCells = getFooterCells(footerRows[2]);
        expectStickyStyles(footerCells[0], '11', {bottom: '0px', left: '0px'});
        expectStickyBorderClass(footerCells[0], {bottom: true, left: true});
        expectStickyStyles(footerCells[1], '10', {bottom: '0px'});
        expectStickyBorderClass(footerCells[1], {bottom: true});
        expectStickyStyles(footerCells[2], '10', {bottom: '0px'});
        expectStickyBorderClass(footerCells[2], {bottom: true});
        expectStickyStyles(footerCells[3], '10', {bottom: '0px'});
        expectStickyBorderClass(footerCells[3], {bottom: true});
        expectStickyStyles(footerCells[4], '10', {bottom: '0px'});
        expectStickyBorderClass(footerCells[4], {bottom: true});
        expectStickyStyles(footerCells[5], '11', {bottom: '0px', right: '0px'});
        expectStickyBorderClass(footerCells[5], {bottom: true, right: true});
        expectNoStickyStyles(footerRows);

        expect(component.mostRecentStickyHeaderRowsUpdate).toEqual({
          sizes: [headerRows[0].getBoundingClientRect().height],
          offsets: [0],
          elements: [getHeaderCells(headerRows[0])],
        });
        expect(component.mostRecentStickyFooterRowsUpdate).toEqual({
          sizes: [footerRows[2].getBoundingClientRect().height],
          offsets: [0],
          elements: [getFooterCells(footerRows[2])],
        });
        expect(component.mostRecentStickyColumnsUpdate).toEqual({
          sizes: [getCells(dataRows[0])[0].getBoundingClientRect().width],
        });
        expect(component.mostRecentStickyEndColumnsUpdate).toEqual({
          sizes: [getCells(dataRows[0])[5].getBoundingClientRect().width],
        });

        component.stickyHeaders = [];
        component.stickyFooters = [];
        component.stickyStartColumns = [];
        component.stickyEndColumns = [];
        fixture.changeDetectorRef.markForCheck();
        fixture.detectChanges();
        await new Promise(r => setTimeout(r));

        headerRows.forEach(row => expectNoStickyStyles([row, ...getHeaderCells(row)]));
        dataRows.forEach(row => expectNoStickyStyles([row, ...getCells(row)]));
        footerRows.forEach(row => expectNoStickyStyles([row, ...getFooterCells(row)]));

        expect(component.mostRecentStickyHeaderRowsUpdate).toEqual({
          sizes: [],
          offsets: [],
          elements: [],
        });
        expect(component.mostRecentStickyFooterRowsUpdate).toEqual({
          sizes: [],
          offsets: [],
          elements: [],
        });
        expect(component.mostRecentStickyColumnsUpdate).toEqual({sizes: []});
        expect(component.mostRecentStickyEndColumnsUpdate).toEqual({sizes: []});
      });
    });
  });

  describe('with trackBy', () => {
    function createTestComponentWithTrackyByTable(trackByStrategy: string) {
      fixture = TestBed.createComponent(TrackByCdkTableApp);

      component = fixture.componentInstance;
      component.trackByStrategy = trackByStrategy;

      tableElement = fixture.nativeElement.querySelector('cdk-table');
      fixture.detectChanges();

      // Each row receives an attribute 'initialIndex' the element's original place
      getRows(tableElement).forEach((row: Element, index: number) => {
        row.setAttribute('initialIndex', index.toString());
      });

      // Prove that the attributes match their indicies
      const initialRows = getRows(tableElement);
      expect(initialRows[0].getAttribute('initialIndex')).toBe('0');
      expect(initialRows[1].getAttribute('initialIndex')).toBe('1');
      expect(initialRows[2].getAttribute('initialIndex')).toBe('2');
    }

    // Swap first two elements, remove the third, add new data
    function mutateData() {
      // Swap first and second data in data array
      const copiedData = component.dataSource.data.slice();
      const temp = copiedData[0];
      copiedData[0] = copiedData[1];
      copiedData[1] = temp;

      // Remove the third element
      copiedData.splice(2, 1);

      // Add new data
      component.dataSource.data = copiedData;
      component.dataSource.addData();
    }

    it('should add/remove/move rows with reference-based trackBy', () => {
      createTestComponentWithTrackyByTable('reference');
      mutateData();

      // Expect that the first and second rows were swapped and that the last row is new
      const changedRows = getRows(tableElement);
      expect(changedRows.length).toBe(3);
      expect(changedRows[0].getAttribute('initialIndex')).toBe('1');
      expect(changedRows[1].getAttribute('initialIndex')).toBe('0');
      expect(changedRows[2].getAttribute('initialIndex')).toBe(null);
    });

    it('should add/remove/move rows with changed references without property-based trackBy', () => {
      createTestComponentWithTrackyByTable('reference');
      mutateData();

      // Change each item reference to show that the trackby is not checking the item properties.
      component.dataSource.data = component.dataSource.data.map((item: TestData) => ({
        a: item.a,
        b: item.b,
        c: item.c,
      }));

      // Expect that all the rows are considered new since their references are all different
      const changedRows = getRows(tableElement);
      expect(changedRows.length).toBe(3);
      expect(changedRows[0].getAttribute('initialIndex')).toBe(null);
      expect(changedRows[1].getAttribute('initialIndex')).toBe(null);
      expect(changedRows[2].getAttribute('initialIndex')).toBe(null);
    });

    it('should add/remove/move rows with changed references with property-based trackBy', () => {
      createTestComponentWithTrackyByTable('propertyA');
      mutateData();

      // Change each item reference to show that the trackby is checking the item properties.
      // Otherwise this would cause them all to be removed/added.
      component.dataSource.data = component.dataSource.data.map((item: TestData) => ({
        a: item.a,
        b: item.b,
        c: item.c,
      }));

      // Expect that the first and second rows were swapped and that the last row is new
      const changedRows = getRows(tableElement);
      expect(changedRows.length).toBe(3);
      expect(changedRows[0].getAttribute('initialIndex')).toBe('1');
      expect(changedRows[1].getAttribute('initialIndex')).toBe('0');
      expect(changedRows[2].getAttribute('initialIndex')).toBe(null);
    });

    it('should add/remove/move rows with changed references with index-based trackBy', () => {
      createTestComponentWithTrackyByTable('index');
      mutateData();

      // Change each item reference to show that the trackby is checking the index.
      // Otherwise this would cause them all to be removed/added.
      component.dataSource.data = component.dataSource.data.map((item: TestData) => ({
        a: item.a,
        b: item.b,
        c: item.c,
      }));

      // Expect first two to be the same since they were swapped but indicies are consistent.
      // The third element was removed and caught by the table so it was removed before another
      // item was added, so it is without an initial index.
      const changedRows = getRows(tableElement);
      expect(changedRows.length).toBe(3);
      expect(changedRows[0].getAttribute('initialIndex')).toBe('0');
      expect(changedRows[1].getAttribute('initialIndex')).toBe('1');
      expect(changedRows[2].getAttribute('initialIndex')).toBe(null);
    });

    it('should change row implicit data even when trackBy finds no changes', () => {
      createTestComponentWithTrackyByTable('index');
      const firstRow = getRows(tableElement)[0];
      expect(firstRow.textContent!.trim()).toBe('a_1 b_1');
      expect(firstRow.getAttribute('initialIndex')).toBe('0');
      mutateData();

      // Change each item reference to show that the trackby is checking the index.
      // Otherwise this would cause them all to be removed/added.
      component.dataSource.data = component.dataSource.data.map((item: TestData) => ({
        a: item.a,
        b: item.b,
        c: item.c,
      }));

      // Expect the rows were given the right implicit data even though the rows were not moved.
      fixture.detectChanges();
      expect(firstRow.textContent!.trim()).toBe('a_2 b_2');
      expect(firstRow.getAttribute('initialIndex')).toBe('0');
    });
  });

  it('should match the right table content with dynamic data source', () => {
    setupTableTestApp(DynamicDataSourceCdkTableApp);

    // Expect that the component has no data source and the table element reflects empty data.
    expect(component.dataSource).toBeUndefined();
    expectTableToMatchContent(tableElement, [['Column A']]);

    // Add a data source that has initialized data. Expect that the table shows this data.
    const dynamicDataSource = new FakeDataSource();
    component.dataSource = dynamicDataSource;
    fixture.changeDetectorRef.markForCheck();
    fixture.detectChanges();
    expect(dynamicDataSource.isConnected).toBe(true);

    const data = component.dataSource.data;
    expectTableToMatchContent(tableElement, [['Column A'], [data[0].a], [data[1].a], [data[2].a]]);

    // Remove the data source and check to make sure the table is empty again.
    component.dataSource = undefined;
    fixture.changeDetectorRef.markForCheck();
    fixture.detectChanges();

    // Expect that the old data source has been disconnected.
    expect(dynamicDataSource.isConnected).toBe(false);
    expectTableToMatchContent(tableElement, [['Column A']]);

    // Reconnect a data source and check that the table is populated
    const newDynamicDataSource = new FakeDataSource();
    component.dataSource = newDynamicDataSource;
    fixture.changeDetectorRef.markForCheck();
    fixture.detectChanges();
    expect(newDynamicDataSource.isConnected).toBe(true);

    const newData = component.dataSource.data;
    expectTableToMatchContent(tableElement, [
      ['Column A'],
      [newData[0].a],
      [newData[1].a],
      [newData[2].a],
    ]);
  });

  it('should be able to apply classes to rows based on their context', () => {
    setupTableTestApp(RowContextCdkTableApp);

    let rowElements = tableElement.querySelectorAll('cdk-row');

    // Rows should not have any context classes
    for (let i = 0; i < rowElements.length; i++) {
      expect(rowElements[i].classList.contains('custom-row-class-first')).toBe(false);
      expect(rowElements[i].classList.contains('custom-row-class-last')).toBe(false);
      expect(rowElements[i].classList.contains('custom-row-class-even')).toBe(false);
      expect(rowElements[i].classList.contains('custom-row-class-odd')).toBe(false);
    }

    // Enable all the context classes
    component.enableRowContextClasses = true;
    fixture.changeDetectorRef.markForCheck();
    fixture.detectChanges();

    expect(rowElements[0].classList.contains('custom-row-class-first')).toBe(true);
    expect(rowElements[0].classList.contains('custom-row-class-last')).toBe(false);
    expect(rowElements[0].classList.contains('custom-row-class-even')).toBe(true);
    expect(rowElements[0].classList.contains('custom-row-class-odd')).toBe(false);

    expect(rowElements[1].classList.contains('custom-row-class-first')).toBe(false);
    expect(rowElements[1].classList.contains('custom-row-class-last')).toBe(false);
    expect(rowElements[1].classList.contains('custom-row-class-even')).toBe(false);
    expect(rowElements[1].classList.contains('custom-row-class-odd')).toBe(true);

    expect(rowElements[2].classList.contains('custom-row-class-first')).toBe(false);
    expect(rowElements[2].classList.contains('custom-row-class-last')).toBe(true);
    expect(rowElements[2].classList.contains('custom-row-class-even')).toBe(true);
    expect(rowElements[2].classList.contains('custom-row-class-odd')).toBe(false);
  });

  it('should be able to apply classes to cells based on their row context', () => {
    setupTableTestApp(RowContextCdkTableApp);

    const rowElements = fixture.nativeElement.querySelectorAll('cdk-row');

    for (let i = 0; i < rowElements.length; i++) {
      // Cells should not have any context classes
      const cellElements = rowElements[i].querySelectorAll('cdk-cell');
      for (let j = 0; j < cellElements.length; j++) {
        expect(cellElements[j].classList.contains('custom-cell-class-first')).toBe(false);
        expect(cellElements[j].classList.contains('custom-cell-class-last')).toBe(false);
        expect(cellElements[j].classList.contains('custom-cell-class-even')).toBe(false);
        expect(cellElements[j].classList.contains('custom-cell-class-odd')).toBe(false);
      }
    }

    // Enable the context classes
    component.enableCellContextClasses = true;
    fixture.changeDetectorRef.markForCheck();
    fixture.detectChanges();

    let cellElement = rowElements[0].querySelectorAll('cdk-cell')[0];
    expect(cellElement.classList.contains('custom-cell-class-first')).toBe(true);
    expect(cellElement.classList.contains('custom-cell-class-last')).toBe(false);
    expect(cellElement.classList.contains('custom-cell-class-even')).toBe(true);
    expect(cellElement.classList.contains('custom-cell-class-odd')).toBe(false);

    cellElement = rowElements[1].querySelectorAll('cdk-cell')[0];
    expect(cellElement.classList.contains('custom-cell-class-first')).toBe(false);
    expect(cellElement.classList.contains('custom-cell-class-last')).toBe(false);
    expect(cellElement.classList.contains('custom-cell-class-even')).toBe(false);
    expect(cellElement.classList.contains('custom-cell-class-odd')).toBe(true);

    cellElement = rowElements[2].querySelectorAll('cdk-cell')[0];
    expect(cellElement.classList.contains('custom-cell-class-first')).toBe(false);
    expect(cellElement.classList.contains('custom-cell-class-last')).toBe(true);
    expect(cellElement.classList.contains('custom-cell-class-even')).toBe(true);
    expect(cellElement.classList.contains('custom-cell-class-odd')).toBe(false);
  });

  it('should be able to show a message when no data is being displayed in the strategy ChangeDetectionOnPush', () => {
    setupTableTestApp(WrapNativeHtmlTableAppOnPush);

    expect(tableElement.querySelector('.cdk-no-data-row')).toBeFalsy();

    component.dataSource.data = [];

    fixture.detectChanges();

    const noDataRow = tableElement.querySelector('.cdk-no-data-row')!;
    expect(noDataRow).toBeTruthy();
    expect(noDataRow.getAttribute('colspan')).toEqual('3');
  });

  describe('virtual scrolling', () => {
    async function createVirtualScroll<T>(component: Type<T>): Promise<{
      fixture: ComponentFixture<T>;
      table: HTMLTableElement;
    }> {
      const fixture = TestBed.createComponent(component);

      // Init logic copied from the virtual scroll tests.
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
      await fixture.whenStable();

      await new Promise(resolve => requestAnimationFrame(resolve));
      await fixture.whenStable();
      fixture.detectChanges();

      return {
        fixture,
        table: fixture.nativeElement.querySelector('table'),
      };
    }

    async function triggerScroll(
      fixture: ComponentFixture<{viewport: CdkVirtualScrollViewport}>,
      offset: number,
    ) {
      const viewport = fixture.componentInstance.viewport;
      viewport.scrollToOffset(offset);
      dispatchFakeEvent(viewport.scrollable!.getElementRef().nativeElement, 'scroll');
      await new Promise(resolve => setTimeout(resolve, 50));
    }

    it('should render ordinary tables inside virtual scroll items without attaching them to the viewport', async () => {
      const {fixture} = await createVirtualScroll(TablesInsideVirtualScrollItems);
      const viewport = fixture.componentInstance.viewport;
      const checkRenderedTables = () => {
        const groups: HTMLElement[] = Array.from(
          fixture.nativeElement.querySelectorAll('.table-group'),
        );

        expect(groups.length).toBeGreaterThan(0);
        expect(groups.length).toBeLessThan(fixture.componentInstance.groups.length);
        expect(viewport.getDataLength()).toBe(fixture.componentInstance.groups.length);

        for (const group of groups) {
          const table = group.querySelector('table')!;
          const data = fixture.componentInstance.groups[Number(group.getAttribute('data-group'))];
          expect(getRows(table).map(row => row.textContent!.trim())).toEqual(data.rows);
          expect(table.classList).not.toContain('cdk-table-fixed-layout');
        }
      };

      checkRenderedTables();
      await triggerScroll(fixture, 1000);
      await fixture.whenStable();
      fixture.detectChanges();

      expect(viewport.getRenderedRange().start).toBeGreaterThan(0);
      checkRenderedTables();
    });

    it('should not render the full data set when using virtual scrolling', async () => {
      const {fixture, table} = await createVirtualScroll(TableWithVirtualScroll);
      expect(fixture.componentInstance.dataSource.data.length).toBeGreaterThan(2000);
      expect(getRows(table).length).toBe(10);
    });

    it('should maintain a limited amount of data as the user is scrolling', async () => {
      const {fixture, table} = await createVirtualScroll(TableWithVirtualScroll);
      expect(getRows(table).length).toBe(10);

      await triggerScroll(fixture, 500);
      expect(getRows(table).length).toBe(13);

      await triggerScroll(fixture, 500);
      expect(getRows(table).length).toBe(13);

      await triggerScroll(fixture, 1000);
      expect(getRows(table).length).toBe(12);
    });

    it('should update the table data as the user is scrolling', async () => {
      const {fixture, table} = await createVirtualScroll(TableWithVirtualScroll);

      expectTableToMatchContent(table, [
        ['Column A', 'Column B', 'Column C'],
        ['a_1', 'b_1', 'c_1'],
        ['a_2', 'b_2', 'c_2'],
        ['a_3', 'b_3', 'c_3'],
        ['a_4', 'b_4', 'c_4'],
        ['a_5', 'b_5', 'c_5'],
        ['a_6', 'b_6', 'c_6'],
        ['a_7', 'b_7', 'c_7'],
        ['a_8', 'b_8', 'c_8'],
        ['a_9', 'b_9', 'c_9'],
        ['a_10', 'b_10', 'c_10'],
        ['Footer A', 'Footer B', 'Footer C'],
      ]);

      await triggerScroll(fixture, 1000);

      expectTableToMatchContent(table, [
        ['Column A', 'Column B', 'Column C'],
        ['a_18', 'b_18', 'c_18'],
        ['a_19', 'b_19', 'c_19'],
        ['a_20', 'b_20', 'c_20'],
        ['a_21', 'b_21', 'c_21'],
        ['a_22', 'b_22', 'c_22'],
        ['a_23', 'b_23', 'c_23'],
        ['a_24', 'b_24', 'c_24'],
        ['a_25', 'b_25', 'c_25'],
        ['a_26', 'b_26', 'c_26'],
        ['a_27', 'b_27', 'c_27'],
        ['a_28', 'b_28', 'c_28'],
        ['a_29', 'b_29', 'c_29'],
        ['Footer A', 'Footer B', 'Footer C'],
      ]);
    });

    it('should update the position of sticky cells as the user is scrolling', async () => {
      const {fixture, table} = await createVirtualScroll(TableWithVirtualScroll);
      const assertStickyOffsets = (position: number) => {
        getHeaderCells(table).forEach(cell => expect(cell.style.top).toBe(`${position * -1}px`));
        getFooterCells(table).forEach(cell => expect(cell.style.bottom).toBe(`${position}px`));
      };

      assertStickyOffsets(0);
      await triggerScroll(fixture, 1000);
      assertStickyOffsets(884);
    });

    it('should describe the full data set to assistive technology', async () => {
      const {fixture, table} = await createVirtualScroll(TableWithVirtualScroll);
      const dataLength = fixture.componentInstance.dataSource.data.length;
      const getRowIndexes = (rows: Element[]) => rows.map(row => row.getAttribute('aria-rowindex'));

      // One header row, every data row and one footer row.
      expect(table.getAttribute('aria-rowcount')).toBe(`${dataLength + 2}`);
      expect(getRowIndexes(getHeaderRows(table))).toEqual(['1']);
      expect(getRowIndexes(getRows(table))).toEqual(Array.from({length: 10}, (_, i) => `${i + 2}`));
      expect(getRowIndexes(getFooterRows(table))).toEqual([`${dataLength + 2}`]);

      await triggerScroll(fixture, 1000);

      // The first rendered row is now the 18th data row.
      const rows = getRows(table);
      expect(rows[0].textContent).toContain('a_18');
      expect(getRowIndexes(rows)).toEqual(Array.from({length: rows.length}, (_, i) => `${i + 19}`));
      expect(getRowIndexes(getHeaderRows(table))).toEqual(['1']);
      expect(getRowIndexes(getFooterRows(table))).toEqual([`${dataLength + 2}`]);
    });

    it('should update aria-rowcount when data is added outside the rendered range', async () => {
      const {fixture, table} = await createVirtualScroll(TableWithVirtualScroll);
      const dataSource = fixture.componentInstance.dataSource;
      const initialLength = dataSource.data.length;

      dataSource.addData(5);
      fixture.detectChanges();
      await fixture.whenStable();

      expect(dataSource.data.length).toBe(initialLength + 5);
      expect(table.getAttribute('aria-rowcount')).toBe(`${initialLength + 7}`);
      expect(getFooterRows(table)[0].getAttribute('aria-rowindex')).toBe(`${initialLength + 7}`);
    });

    it('should not set aria row attributes on tables without virtual scrolling', () => {
      const fixture = TestBed.createComponent(NativeHtmlTableApp);
      fixture.detectChanges();
      const table = fixture.nativeElement.querySelector('table');

      expect(table.hasAttribute('aria-rowcount')).toBe(false);
      expect(getRows(table).some(row => row.hasAttribute('aria-rowindex'))).toBe(false);
    });

    it('should force tables with virtual scrolling to have a fixed layout', async () => {
      const {fixture, table} = await createVirtualScroll(TableWithVirtualScroll);
      expect(fixture.componentInstance.isFixedLayout()).toBe(true);
      expect(table.classList).toContain('cdk-table-fixed-layout');

      fixture.componentInstance.isFixedLayout.set(false);
      fixture.detectChanges();

      expect(table.classList).toContain('cdk-table-fixed-layout');
    });

    it('should throw if multiple row templates are used with virtual scrolling', async () => {
      await expectAsync(
        createVirtualScroll(TableWithVirtualScrollAndMultipleDefinitions),
      ).toBeRejectedWithError(
        /Conditional row definitions via the `when` input are not supported when virtual scrolling is enabled/,
      );
    });

    it('should detach from the viewport on destroy', async () => {
      const {fixture} = await createVirtualScroll(ConditionalTableWithVirtualScroll);
      const showTable = fixture.componentInstance.showTable;

      showTable.set(false);
      fixture.detectChanges();
      showTable.set(true);

      // The viewport throws if a new table attaches to it while it's still attached to the old one.
      expect(() => fixture.detectChanges()).not.toThrow();
    });
  });
});

interface TestData {
  a: string;
  b: string;
  c: string;
}

class FakeDataSource extends DataSource<TestData> {
  isConnected = false;

  get data() {
    return this._dataChange.getValue();
  }
  set data(data: TestData[]) {
    this._dataChange.next(data);
  }
  _dataChange = new BehaviorSubject<TestData[]>([]);

  constructor() {
    super();
    for (let i = 0; i < 3; i++) {
      this.addData();
    }
  }

  connect(collectionViewer: CollectionViewer) {
    this.isConnected = true;
    return combineLatest([this._dataChange, collectionViewer.viewChange]).pipe(
      map(data => data[0]),
    );
  }

  disconnect() {
    this.isConnected = false;
  }

  addData(amount = 1) {
    let copiedData = this.data.slice();

    for (let i = 0; i < amount; i++) {
      const nextIndex = copiedData.length + 1;

      copiedData.push({
        a: `a_${nextIndex}`,
        b: `b_${nextIndex}`,
        c: `c_${nextIndex}`,
      });
    }

    this.data = copiedData;
  }
}

class BooleanDataSource extends DataSource<boolean> {
  _dataChange = new BehaviorSubject<boolean[]>([false, true, false, true]);

  connect(): Observable<boolean[]> {
    return this._dataChange;
  }

  disconnect() {}
}

@Component({
  template: `
    <cdk-table [dataSource]="dataSource"
               (contentChanged)="contentChangedCount = contentChangedCount + 1">
      <ng-container cdkColumnDef="column_a">
        <cdk-header-cell *cdkHeaderCellDef> Column A</cdk-header-cell>
        <cdk-cell *cdkCellDef="let row"> {{row.a}} </cdk-cell>
        <cdk-footer-cell *cdkFooterCellDef> Footer A</cdk-footer-cell>
      </ng-container>

      <ng-container cdkColumnDef="column_b">
        <cdk-header-cell *cdkHeaderCellDef> Column B</cdk-header-cell>
        <cdk-cell *cdkCellDef="let row"> {{row.b}} </cdk-cell>
        <cdk-footer-cell *cdkFooterCellDef> Footer B</cdk-footer-cell>
      </ng-container>

      <ng-container cdkColumnDef="column_c">
        <cdk-header-cell *cdkHeaderCellDef> Column C</cdk-header-cell>
        <cdk-cell *cdkCellDef="let row"> {{row.c}} </cdk-cell>
        <cdk-footer-cell *cdkFooterCellDef> Footer C</cdk-footer-cell>
      </ng-container>

      <cdk-header-row class="customHeaderRowClass"
                      *cdkHeaderRowDef="columnsToRender" />
      <cdk-row class="customRowClass"
               *cdkRowDef="let row; columns: columnsToRender" />
      <cdk-footer-row class="customFooterRowClass"
                      *cdkFooterRowDef="columnsToRender" />

      <div *cdkNoDataRow>No data</div>
    </cdk-table>
  `,
  imports: [CdkTableModule],
  changeDetection: ChangeDetectionStrategy.Eager,
})
class SimpleCdkTableApp {
  dataSource = new FakeDataSource();
  columnsToRender = ['column_a', 'column_b', 'column_c'];
  contentChangedCount = 0;

  @ViewChild(CdkTable) table!: CdkTable<TestData>;
}

@Component({
  template: `
    <cdk-table [dataSource]="dataSource">
      <ng-container cdkColumnDef="column_a">
        <cdk-header-cell *cdkHeaderCellDef> Column A</cdk-header-cell>
        <cdk-cell *cdkCellDef="let row"> {{row.a}}</cdk-cell>
      </ng-container>

      <ng-container cdkColumnDef="column_b">
        <cdk-header-cell *cdkHeaderCellDef> Column B</cdk-header-cell>
        <cdk-cell *cdkCellDef="let row"> {{row.b}}</cdk-cell>
      </ng-container>

      <ng-container cdkColumnDef="column_c">
        <cdk-header-cell *cdkHeaderCellDef> Column C</cdk-header-cell>
        <cdk-cell *cdkCellDef="let row"> {{row.c}}</cdk-cell>
      </ng-container>

      <cdk-header-row *cdkHeaderRowDef="columnsToRender" />
      <cdk-row *cdkRowDef="let row; columns: columnsToRender" />
    </cdk-table>
  `,
  imports: [CdkTableModule],
  changeDetection: ChangeDetectionStrategy.Eager,
})
class CdkTableWithDifferentDataInputsApp {
  dataSource: DataSource<TestData> | Observable<TestData[]> | TestData[] | any = null;
  columnsToRender = ['column_a', 'column_b', 'column_c'];

  @ViewChild(CdkTable) table!: CdkTable<TestData>;
}

@Component({
  template: `
    <cdk-table [dataSource]="dataSource">
      <ng-container cdkColumnDef="column_a">
        <cdk-header-cell *cdkHeaderCellDef />
        <cdk-cell *cdkCellDef="let data"> {{data}} </cdk-cell>
      </ng-container>

      <cdk-header-row *cdkHeaderRowDef="['column_a']" />
      <cdk-row *cdkRowDef="let row; columns: ['column_a']" />
    </cdk-table>
  `,
  imports: [CdkTableModule],
  changeDetection: ChangeDetectionStrategy.Eager,
})
class BooleanRowCdkTableApp {
  dataSource = new BooleanDataSource();
}

@Component({
  template: `
    <cdk-table [dataSource]="dataSource"
               (contentChanged)="contentChangedCount = contentChangedCount + 1">
      <ng-container cdkColumnDef="column_a">
        <cdk-header-cell *cdkHeaderCellDef />
        <cdk-cell *cdkCellDef="let data"> {{data}} </cdk-cell>
      </ng-container>

      <cdk-header-row *cdkHeaderRowDef="['column_a']" />
      <cdk-row *cdkRowDef="let row; columns: ['column_a']" />
    </cdk-table>
  `,
  imports: [CdkTableModule],
  changeDetection: ChangeDetectionStrategy.Eager,
})
class NullDataCdkTableApp {
  dataSource = observableOf<any>(null);
  contentChangedCount = 0;
}

@Component({
  template: `
    <cdk-table [dataSource]="[]">
      <ng-container cdkColumnDef="first-header">
        <th cdk-header-cell *cdkHeaderCellDef> first-header </th>
      </ng-container>

      <ng-container cdkColumnDef="second-header">
        <th cdk-header-cell *cdkHeaderCellDef> second-header </th>
      </ng-container>

      <ng-container cdkColumnDef="first-footer">
        <td cdk-footer-cell *cdkFooterCellDef> first-footer </td>
      </ng-container>

      <ng-container cdkColumnDef="second-footer">
        <td cdk-footer-cell *cdkFooterCellDef> second-footer </td>
      </ng-container>

      <tr cdk-header-row *cdkHeaderRowDef="['first-header']"></tr>
      <tr cdk-header-row *cdkHeaderRowDef="['second-header']"></tr>
      <tr cdk-footer-row *cdkFooterRowDef="['first-footer']"></tr>
      <tr cdk-footer-row *cdkFooterRowDef="['second-footer']"></tr>
    </cdk-table>
  `,
  imports: [CdkTableModule],
  changeDetection: ChangeDetectionStrategy.Eager,
})
class MultipleHeaderFooterRowsCdkTableApp {}

@Component({
  template: `
    <cdk-table [dataSource]="dataSource" [multiTemplateDataRows]="multiTemplateDataRows">
      <ng-container cdkColumnDef="column_a">
        <cdk-header-cell *cdkHeaderCellDef> Column A</cdk-header-cell>
        <cdk-cell *cdkCellDef="let row"> {{row.a}}</cdk-cell>
      </ng-container>

      <ng-container cdkColumnDef="column_b">
        <cdk-header-cell *cdkHeaderCellDef> Column B</cdk-header-cell>
        <cdk-cell *cdkCellDef="let row"> {{row.b}}</cdk-cell>
      </ng-container>

      <ng-container cdkColumnDef="column_c">
        <cdk-header-cell *cdkHeaderCellDef> Column C</cdk-header-cell>
        <cdk-cell *cdkCellDef="let row"> {{row.c}}</cdk-cell>
      </ng-container>

      <ng-container cdkColumnDef="index1Column">
        <cdk-header-cell *cdkHeaderCellDef> Column C</cdk-header-cell>
        <cdk-cell *cdkCellDef> index_1_special_row</cdk-cell>
      </ng-container>

      <ng-container cdkColumnDef="c3Column">
        <cdk-header-cell *cdkHeaderCellDef> Column C</cdk-header-cell>
        <cdk-cell *cdkCellDef> c3_special_row</cdk-cell>
      </ng-container>

      <ng-container cdkColumnDef="index">
        <cdk-header-cell *cdkHeaderCellDef> Index</cdk-header-cell>
        <cdk-cell *cdkCellDef="let index = index"> {{index}}</cdk-cell>
      </ng-container>

      <ng-container cdkColumnDef="dataIndex">
        <cdk-header-cell *cdkHeaderCellDef> Data Index</cdk-header-cell>
        <cdk-cell *cdkCellDef="let dataIndex = dataIndex"> {{dataIndex}}</cdk-cell>
      </ng-container>

      <ng-container cdkColumnDef="renderIndex">
        <cdk-header-cell *cdkHeaderCellDef> Render Index</cdk-header-cell>
        <cdk-cell *cdkCellDef="let renderIndex = renderIndex"> {{renderIndex}}</cdk-cell>
      </ng-container>

      <cdk-header-row *cdkHeaderRowDef="columnsToRender" />
      <cdk-row *cdkRowDef="let row; columns: columnsToRender" />
      <cdk-row *cdkRowDef="let row; columns: columnsForIsIndex1Row; when: isIndex1" />
      <cdk-row *cdkRowDef="let row; columns: columnsForHasC3Row; when: hasC3" />
    </cdk-table>
  `,
  imports: [CdkTableModule],
  changeDetection: ChangeDetectionStrategy.Eager,
})
class WhenRowCdkTableApp {
  multiTemplateDataRows = false;
  dataSource = new FakeDataSource();
  columnsToRender = ['column_a', 'column_b', 'column_c'];
  columnsForIsIndex1Row = ['index1Column'];
  columnsForHasC3Row = ['c3Column'];
  isIndex1 = (index: number, _rowData: TestData) => index == 1;
  hasC3 = (_index: number, rowData: TestData) => rowData.c == 'c_3';
  cdr = inject(ChangeDetectorRef);

  constructor() {
    this.dataSource.addData();
  }

  @ViewChild(CdkTable) table!: CdkTable<TestData>;

  showIndexColumns() {
    const indexColumns = ['index', 'dataIndex', 'renderIndex'];
    this.columnsToRender = indexColumns;
    this.columnsForIsIndex1Row = indexColumns;
    this.columnsForHasC3Row = indexColumns;
    this.cdr.markForCheck();
  }
}

@Component({
  template: `
    <cdk-table [dataSource]="dataSource" [trackBy]="trackByIndex">
      <ng-container cdkColumnDef="column_a">
        <cdk-cell *cdkCellDef="let row"> {{row.a}} </cdk-cell>
      </ng-container>

      <cdk-row *cdkRowDef="let row; columns: ['column_a']" class="default-row" />
      <cdk-row *cdkRowDef="let row; columns: ['column_a']; when: isAlternateRow"
               class="alternate-row" />
    </cdk-table>
  `,
  imports: [CdkTableModule],
  changeDetection: ChangeDetectionStrategy.Eager,
})
class WhenRowChangeDetectionCdkTableApp {
  dataSource = new FakeDataSource();
  showAlternate = false;

  @ViewChild(CdkTable) table!: CdkTable<TestData>;

  trackByIndex = (index: number, _item: TestData) => index;
  isAlternateRow = (index: number, _item: TestData) => this.showAlternate && index === 1;
}

@Component({
  template: `
    <cdk-table [dataSource]="dataSource" multiTemplateDataRows>
      <ng-container cdkColumnDef="column_a">
        <cdk-header-cell *cdkHeaderCellDef> Column A</cdk-header-cell>
        <cdk-cell *cdkCellDef="let row"> {{row.a}}</cdk-cell>
      </ng-container>

      <ng-container cdkColumnDef="column_b">
        <cdk-header-cell *cdkHeaderCellDef> Column B</cdk-header-cell>
        <cdk-cell *cdkCellDef="let row"> {{row.b}}</cdk-cell>
      </ng-container>

      <ng-container cdkColumnDef="column_c">
        <cdk-header-cell *cdkHeaderCellDef> Column C</cdk-header-cell>
        <cdk-cell *cdkCellDef="let row"> {{row.c}}</cdk-cell>
      </ng-container>

      <ng-container cdkColumnDef="index1Column">
        <cdk-header-cell *cdkHeaderCellDef> Column C</cdk-header-cell>
        <cdk-cell *cdkCellDef> index_1_special_row</cdk-cell>
      </ng-container>

      <ng-container cdkColumnDef="c3Column">
        <cdk-header-cell *cdkHeaderCellDef> Column C</cdk-header-cell>
        <cdk-cell *cdkCellDef> c3_special_row</cdk-cell>
      </ng-container>

      <ng-container cdkColumnDef="index">
        <cdk-header-cell *cdkHeaderCellDef> Index</cdk-header-cell>
        <cdk-cell *cdkCellDef="let index = index"> {{index}}</cdk-cell>
      </ng-container>

      <ng-container cdkColumnDef="dataIndex">
        <cdk-header-cell *cdkHeaderCellDef> Data Index</cdk-header-cell>
        <cdk-cell *cdkCellDef="let dataIndex = dataIndex"> {{dataIndex}}</cdk-cell>
      </ng-container>

      <ng-container cdkColumnDef="renderIndex">
        <cdk-header-cell *cdkHeaderCellDef> Render Index</cdk-header-cell>
        <cdk-cell *cdkCellDef="let renderIndex = renderIndex"> {{renderIndex}}</cdk-cell>
      </ng-container>

      <cdk-header-row *cdkHeaderRowDef="columnsToRender" />
      <cdk-row *cdkRowDef="let row; columns: columnsToRender" />
      <cdk-row *cdkRowDef="let row; columns: columnsForIsIndex1Row; when: isIndex1" />
      <cdk-row *cdkRowDef="let row; columns: columnsForHasC3Row; when: hasC3" />
    </cdk-table>
  `,
  imports: [CdkTableModule],
  changeDetection: ChangeDetectionStrategy.Eager,
})
class CoercedMultiTemplateDataRows extends WhenRowCdkTableApp {}

@Component({
  template: `
    <cdk-table [dataSource]="dataSource">
      <ng-container cdkColumnDef="column_a">
        <cdk-header-cell *cdkHeaderCellDef> Column A</cdk-header-cell>
        <cdk-cell *cdkCellDef="let row"> {{row.a}}</cdk-cell>
      </ng-container>

      <ng-container cdkColumnDef="column_b">
        <cdk-header-cell *cdkHeaderCellDef> Column B</cdk-header-cell>
        <cdk-cell *cdkCellDef="let row"> {{row.b}}</cdk-cell>
      </ng-container>

      <ng-container cdkColumnDef="column_c">
        <cdk-header-cell *cdkHeaderCellDef> Column C</cdk-header-cell>
        <cdk-cell *cdkCellDef="let row"> {{row.c}}</cdk-cell>
      </ng-container>

      <ng-container cdkColumnDef="index1Column">
        <cdk-header-cell *cdkHeaderCellDef> Column C</cdk-header-cell>
        <cdk-cell *cdkCellDef> index_1_special_row </cdk-cell>
      </ng-container>

      <ng-container cdkColumnDef="c3Column">
        <cdk-header-cell *cdkHeaderCellDef> Column C</cdk-header-cell>
        <cdk-cell *cdkCellDef> c3_special_row </cdk-cell>
      </ng-container>

      <cdk-header-row *cdkHeaderRowDef="columnsToRender" />
      <cdk-row *cdkRowDef="let row; columns: ['index1Column']; when: isIndex1" />
      <cdk-row *cdkRowDef="let row; columns: ['c3Column']; when: hasC3" />
    </cdk-table>
  `,
  imports: [CdkTableModule],
  changeDetection: ChangeDetectionStrategy.Eager,
})
class WhenRowWithoutDefaultCdkTableApp {
  dataSource = new FakeDataSource();
  columnsToRender = ['column_a', 'column_b', 'column_c'];
  isIndex1 = (index: number, _rowData: TestData) => index == 1;
  hasC3 = (_index: number, rowData: TestData) => rowData.c == 'c_3';

  @ViewChild(CdkTable) table!: CdkTable<TestData>;
}

@Component({
  template: `
    <cdk-table [dataSource]="dataSource">
      <ng-container cdkColumnDef="column_a">
        <cdk-header-cell *cdkHeaderCellDef> Column A</cdk-header-cell>
        <cdk-cell *cdkCellDef="let row"> {{row.a}}</cdk-cell>
      </ng-container>

      <ng-container cdkColumnDef="column_b">
        <cdk-header-cell *cdkHeaderCellDef> Column B</cdk-header-cell>
        <cdk-cell *cdkCellDef="let row"> {{row.b}}</cdk-cell>
      </ng-container>

      <ng-container cdkColumnDef="column_c">
        <cdk-header-cell *cdkHeaderCellDef> Column C</cdk-header-cell>
        <cdk-cell *cdkCellDef="let row"> {{row.c}}</cdk-cell>
      </ng-container>

      <ng-container cdkColumnDef="index1Column">
        <cdk-header-cell *cdkHeaderCellDef> Column C</cdk-header-cell>
        <cdk-cell *cdkCellDef> index_1_special_row </cdk-cell>
      </ng-container>

      <ng-container cdkColumnDef="c3Column">
        <cdk-header-cell *cdkHeaderCellDef> Column C</cdk-header-cell>
        <cdk-cell *cdkCellDef> c3_special_row </cdk-cell>
      </ng-container>

      <cdk-header-row *cdkHeaderRowDef="columnsToRender" />
      <cdk-row *cdkRowDef="let row; columns: columnsToRender" />
      <cdk-row *cdkRowDef="let row; columns: ['index1Column']" />
      <cdk-row *cdkRowDef="let row; columns: ['c3Column']; when: hasC3" />
    </cdk-table>
  `,
  imports: [CdkTableModule],
  changeDetection: ChangeDetectionStrategy.Eager,
})
class WhenRowMultipleDefaultsCdkTableApp {
  dataSource = new FakeDataSource();
  columnsToRender = ['column_a', 'column_b', 'column_c'];
  hasC3 = (_index: number, rowData: TestData) => rowData.c == 'c_3';

  @ViewChild(CdkTable) table!: CdkTable<TestData>;
}

@Component({
  template: `
    <cdk-table [dataSource]="dataSource">
      <ng-container cdkColumnDef="column_a">
        <cdk-header-cell *cdkHeaderCellDef> Column A</cdk-header-cell>
        <cdk-cell *cdkCellDef="let row"> {{row.a}}</cdk-cell>
      </ng-container>

      <cdk-header-row *cdkHeaderRowDef="columnsToRender" />
      <cdk-row *cdkRowDef="let row; columns: columnsToRender" />
    </cdk-table>
  `,
  imports: [CdkTableModule],
  changeDetection: ChangeDetectionStrategy.Eager,
})
class DynamicDataSourceCdkTableApp {
  dataSource!: FakeDataSource;
  columnsToRender = ['column_a'];

  @ViewChild(CdkTable) table!: CdkTable<TestData>;
}

@Component({
  template: `
    <cdk-table [dataSource]="dataSource" [trackBy]="trackBy">
      <ng-container cdkColumnDef="column_a">
        <cdk-header-cell *cdkHeaderCellDef> Column A</cdk-header-cell>
        <cdk-cell *cdkCellDef="let row"> {{row.a}}</cdk-cell>
      </ng-container>

      <ng-container cdkColumnDef="column_b">
        <cdk-header-cell *cdkHeaderCellDef> Column B</cdk-header-cell>
        <cdk-cell *cdkCellDef="let row"> {{row.b}}</cdk-cell>
      </ng-container>

      <cdk-header-row *cdkHeaderRowDef="columnsToRender" />
      <cdk-row *cdkRowDef="let row; columns: columnsToRender" />
    </cdk-table>
  `,
  imports: [CdkTableModule],
  changeDetection: ChangeDetectionStrategy.Eager,
})
class TrackByCdkTableApp {
  trackByStrategy: 'reference' | 'propertyA' | 'index' = 'reference';

  dataSource = new FakeDataSource();
  columnsToRender = ['column_a', 'column_b'];

  @ViewChild(CdkTable) table!: CdkTable<TestData>;

  trackBy = (index: number, item: TestData) => {
    switch (this.trackByStrategy) {
      case 'reference':
        return item;
      case 'propertyA':
        return item.a;
      case 'index':
        return index;
    }
  };
}

class StickyPositioningListenerTest implements StickyPositioningListener {
  mostRecentStickyColumnsUpdate?: StickyUpdate;
  mostRecentStickyEndColumnsUpdate?: StickyUpdate;
  mostRecentStickyHeaderRowsUpdate?: StickyUpdate;
  mostRecentStickyFooterRowsUpdate?: StickyUpdate;

  stickyColumnsUpdated(update: StickyUpdate) {
    this.mostRecentStickyColumnsUpdate = update;
  }

  stickyEndColumnsUpdated(update: StickyUpdate) {
    this.mostRecentStickyEndColumnsUpdate = update;
  }

  stickyHeaderRowsUpdated(update: StickyUpdate) {
    this.mostRecentStickyHeaderRowsUpdate = update;
  }

  stickyFooterRowsUpdated(update: StickyUpdate) {
    this.mostRecentStickyFooterRowsUpdate = update;
  }
}

@Component({
  template: `
    <cdk-table [dataSource]="dataSource" [dir]="dir">
      @for (column of columns; track column) {
        <ng-container [cdkColumnDef]="column"
                      [sticky]="isStuck(stickyStartColumns, column)"
                      [stickyEnd]="isStuck(stickyEndColumns, column)">
          <cdk-header-cell *cdkHeaderCellDef> Header {{column}} </cdk-header-cell>
          <cdk-cell *cdkCellDef>{{column}}</cdk-cell>
          <cdk-footer-cell *cdkFooterCellDef> Footer {{column}} </cdk-footer-cell>
        </ng-container>
      }

      <cdk-header-row *cdkHeaderRowDef="columns; sticky: isStuck(stickyHeaders, 'header-1')" />
      <cdk-header-row *cdkHeaderRowDef="columns; sticky: isStuck(stickyHeaders, 'header-2')" />
      <cdk-header-row *cdkHeaderRowDef="columns; sticky: isStuck(stickyHeaders, 'header-3')" />

      <cdk-row *cdkRowDef="let row; columns: columns" />

      <cdk-footer-row *cdkFooterRowDef="columns; sticky: isStuck(stickyFooters, 'footer-1')" />
      <cdk-footer-row *cdkFooterRowDef="columns; sticky: isStuck(stickyFooters, 'footer-2')" />
      <cdk-footer-row *cdkFooterRowDef="columns; sticky: isStuck(stickyFooters, 'footer-3')" />
    </cdk-table>
  `,
  styles: `
    .cdk-header-cell, .cdk-cell, .cdk-footer-cell {
      display: block;
      width: 20px;
    }
    .cdk-header-row, .cdk-row, .cdk-footer-row {
      display: flex;
    }
  `,
  providers: [{provide: STICKY_POSITIONING_LISTENER, useExisting: StickyFlexLayoutCdkTableApp}],
  imports: [CdkTableModule, BidiModule],
  changeDetection: ChangeDetectionStrategy.Eager,
})
class StickyFlexLayoutCdkTableApp extends StickyPositioningListenerTest {
  dataSource = new FakeDataSource();
  columns = ['column-1', 'column-2', 'column-3', 'column-4', 'column-5', 'column-6'];

  @ViewChild(CdkTable) table!: CdkTable<TestData>;

  dir: Direction = 'ltr';
  stickyHeaders: string[] = [];
  stickyFooters: string[] = [];
  stickyStartColumns: string[] = [];
  stickyEndColumns: string[] = [];

  isStuck(list: string[], id: string) {
    return list.indexOf(id) != -1;
  }
}

@Component({
  template: `
    <table cdk-table [dataSource]="dataSource">
      @for (column of columns; track column) {
        <ng-container [cdkColumnDef]="column"
                      [sticky]="isStuck(stickyStartColumns, column)"
                      [stickyEnd]="isStuck(stickyEndColumns, column)">
          <th cdk-header-cell *cdkHeaderCellDef> Header {{column}} </th>
          <td cdk-cell *cdkCellDef="let row"> {{column}} </td>
          <td cdk-footer-cell *cdkFooterCellDef> Footer {{column}} </td>
        </ng-container>
      }

      <tr cdk-header-row *cdkHeaderRowDef="columns; sticky: isStuck(stickyHeaders, 'header-1')">
      </tr>
      <tr cdk-header-row *cdkHeaderRowDef="columns; sticky: isStuck(stickyHeaders, 'header-2')">
      </tr>
      <tr cdk-header-row *cdkHeaderRowDef="columns; sticky: isStuck(stickyHeaders, 'header-3')">
      </tr>

      <tr cdk-row *cdkRowDef="let row; columns: columns"></tr>

      <tr cdk-footer-row *cdkFooterRowDef="columns; sticky: isStuck(stickyFooters, 'footer-1')">
      </tr>
      <tr cdk-footer-row *cdkFooterRowDef="columns; sticky: isStuck(stickyFooters, 'footer-2')">
      </tr>
      <tr cdk-footer-row *cdkFooterRowDef="columns; sticky: isStuck(stickyFooters, 'footer-3')">
      </tr>
    </table>
  `,
  styles: `
    .cdk-header-cell, .cdk-cell, .cdk-footer-cell {
      display: block;
      width: 20px;
      box-sizing: border-box;
    }
  `,
  providers: [{provide: STICKY_POSITIONING_LISTENER, useExisting: StickyNativeLayoutCdkTableApp}],
  imports: [CdkTableModule],
  changeDetection: ChangeDetectionStrategy.Eager,
})
class StickyNativeLayoutCdkTableApp extends StickyPositioningListenerTest {
  dataSource = new FakeDataSource();
  columns = ['column-1', 'column-2', 'column-3', 'column-4', 'column-5', 'column-6'];

  @ViewChild(CdkTable) table!: CdkTable<TestData>;

  stickyHeaders: string[] = [];
  stickyFooters: string[] = [];
  stickyStartColumns: string[] = [];
  stickyEndColumns: string[] = [];

  isStuck(list: string[], id: string) {
    return list.indexOf(id) != -1;
  }
}

@Component({
  template: `
    <cdk-table [dataSource]="dataSource">
      @for (column of dynamicColumns; track column) {
        <ng-container [cdkColumnDef]="column">
          <cdk-header-cell *cdkHeaderCellDef> {{column}} </cdk-header-cell>
          <cdk-cell *cdkCellDef="let row"> {{column}} </cdk-cell>
        </ng-container>
      }

      <cdk-header-row *cdkHeaderRowDef="dynamicColumns" />
      <cdk-row *cdkRowDef="let row; columns: dynamicColumns;" />
    </cdk-table>
  `,
  imports: [CdkTableModule],
  changeDetection: ChangeDetectionStrategy.Eager,
})
class DynamicColumnDefinitionsCdkTableApp {
  dynamicColumns: any[] = [];
  dataSource = new FakeDataSource();

  @ViewChild(CdkTable) table!: CdkTable<TestData>;
}

@Component({
  template: `
    <cdk-table [dataSource]="dataSource" role="treegrid">
      <ng-container cdkColumnDef="column_a">
        <cdk-header-cell *cdkHeaderCellDef> Column A</cdk-header-cell>
        <cdk-cell *cdkCellDef="let row"> {{row.a}}</cdk-cell>
      </ng-container>

      <cdk-header-row *cdkHeaderRowDef="columnsToRender" />
      <cdk-row *cdkRowDef="let row; columns: columnsToRender" />
    </cdk-table>
  `,
  imports: [CdkTableModule],
  changeDetection: ChangeDetectionStrategy.Eager,
})
class CustomRoleCdkTableApp {
  dataSource = new FakeDataSource();
  columnsToRender = ['column_a'];

  @ViewChild(CdkTable) table!: CdkTable<TestData>;
}

@Component({
  template: `
    <cdk-table [dataSource]="dataSource">
      <ng-container [cdkColumnDef]="columnsToRender[0]">
        <cdk-header-cell *cdkHeaderCellDef> Column A</cdk-header-cell>
        <cdk-cell *cdkCellDef="let row"> {{row.a}}</cdk-cell>
      </ng-container>

      <cdk-header-row *cdkHeaderRowDef="columnsToRender" />
      <cdk-row *cdkRowDef="let row; columns: columnsToRender" />
    </cdk-table>
  `,
  imports: [CdkTableModule],
  changeDetection: ChangeDetectionStrategy.Eager,
})
class CrazyColumnNameCdkTableApp {
  dataSource = new FakeDataSource();
  columnsToRender = ['crazy-column-NAME-1!@#$%^-_&*()2'];

  @ViewChild(CdkTable) table!: CdkTable<TestData>;
}

@Component({
  template: `
    <cdk-table [dataSource]="dataSource">
      <ng-container cdkColumnDef="column_a">
        <cdk-header-cell *cdkHeaderCellDef> Column A</cdk-header-cell>
        <cdk-cell *cdkCellDef="let row"> {{row.a}}</cdk-cell>
      </ng-container>

      <ng-container cdkColumnDef="column_a">
        <cdk-header-cell *cdkHeaderCellDef> Column A</cdk-header-cell>
        <cdk-cell *cdkCellDef="let row"> {{row.a}}</cdk-cell>
      </ng-container>

      <cdk-header-row *cdkHeaderRowDef="['column_a']" />
      <cdk-row *cdkRowDef="let row; columns: ['column_a']" />
    </cdk-table>
  `,
  imports: [CdkTableModule],
  changeDetection: ChangeDetectionStrategy.Eager,
})
class DuplicateColumnDefNameCdkTableApp {
  dataSource = new FakeDataSource();
}

@Component({
  template: `
    <cdk-table [dataSource]="dataSource">
      <ng-container cdkColumnDef="column_b">
        <cdk-header-cell *cdkHeaderCellDef> Column A</cdk-header-cell>
        <cdk-cell *cdkCellDef="let row"> {{row.a}}</cdk-cell>
      </ng-container>

      <cdk-header-row *cdkHeaderRowDef="['column_a']" />
      <cdk-row *cdkRowDef="let row; columns: ['column_a']" />
    </cdk-table>
  `,
  imports: [CdkTableModule],
  changeDetection: ChangeDetectionStrategy.Eager,
})
class MissingColumnDefCdkTableApp {
  dataSource = new FakeDataSource();
}

@Component({
  template: `
    <cdk-table [dataSource]="dataSource">
      <ng-container cdkColumnDef="column_b">
        <cdk-header-cell *cdkHeaderCellDef> Column A</cdk-header-cell>
        <cdk-cell *cdkCellDef="let row"> {{row.a}}</cdk-cell>
      </ng-container>

      <cdk-header-row *cdkHeaderRowDef="displayedColumns" />
      <cdk-row *cdkRowDef="let row; columns: displayedColumns" />
    </cdk-table>
  `,
  imports: [CdkTableModule],
  changeDetection: ChangeDetectionStrategy.Eager,
})
class MissingColumnDefAfterRenderCdkTableApp implements AfterViewInit {
  dataSource!: FakeDataSource;
  displayedColumns: string[] = [];
  cdr = inject(ChangeDetectorRef);

  ngAfterViewInit() {
    setTimeout(() => {
      this.displayedColumns = ['column_a'];
      this.cdr.markForCheck();
    }, 0);
  }
}

@Component({
  template: `
    <cdk-table [dataSource]="dataSource">
      <ng-container cdkColumnDef="column_a">
        <cdk-header-cell *cdkHeaderCellDef> Column A</cdk-header-cell>
        <cdk-cell *cdkCellDef="let row"> {{row.a}}</cdk-cell>
      </ng-container>
    </cdk-table>
  `,
  imports: [CdkTableModule],
  changeDetection: ChangeDetectionStrategy.Eager,
})
class MissingAllRowDefsCdkTableApp {
  dataSource = new FakeDataSource();
}

@Component({
  template: `
    <cdk-table [dataSource]="dataSource">
      <ng-container cdkColumnDef="column_a">
        <cdk-header-cell *cdkHeaderCellDef> Column A</cdk-header-cell>
        <cdk-cell *cdkCellDef="let row"> {{row.a}} </cdk-cell>
        <cdk-footer-cell *cdkFooterCellDef> Footer A </cdk-footer-cell>
      </ng-container>

      <cdk-row *cdkRowDef="let row; columns: ['column_a']" />
      <cdk-footer-row *cdkFooterRowDef="['column_a']" />
    </cdk-table>
  `,
  imports: [CdkTableModule],
  changeDetection: ChangeDetectionStrategy.Eager,
})
class MissingHeaderRowDefCdkTableApp {
  dataSource = new FakeDataSource();
}

@Component({
  template: `
    <cdk-table [dataSource]="dataSource">
      <ng-container cdkColumnDef="column_a">
        <cdk-header-cell *cdkHeaderCellDef> Column A</cdk-header-cell>
        <cdk-cell *cdkCellDef="let row"> {{row.a}} </cdk-cell>
        <cdk-footer-cell *cdkFooterCellDef> Footer A </cdk-footer-cell>
      </ng-container>

      <cdk-header-row *cdkHeaderRowDef="['column_a']" />
      <cdk-footer-row *cdkFooterRowDef="['column_a']" />
    </cdk-table>
  `,
  imports: [CdkTableModule],
  changeDetection: ChangeDetectionStrategy.Eager,
})
class MissingRowDefCdkTableApp {
  dataSource = new FakeDataSource();
}

@Component({
  template: `
    <cdk-table [dataSource]="dataSource">
      <ng-container cdkColumnDef="column_a">
        <cdk-header-cell *cdkHeaderCellDef> Column A</cdk-header-cell>
        <cdk-cell *cdkCellDef="let row"> {{row.a}} </cdk-cell>
        <cdk-footer-cell *cdkFooterCellDef> Footer A </cdk-footer-cell>
      </ng-container>

      <cdk-header-row *cdkHeaderRowDef="['column_a']" />
      <cdk-row *cdkRowDef="let row; columns: ['column_a']" />
    </cdk-table>
  `,
  imports: [CdkTableModule],
  changeDetection: ChangeDetectionStrategy.Eager,
})
class MissingFooterRowDefCdkTableApp {
  dataSource = new FakeDataSource();
}

@Component({
  template: `
    <cdk-table [dataSource]="dataSource">
      <ng-container cdkColumnDef="column_a">
        <cdk-header-cell *cdkHeaderCellDef> Column A</cdk-header-cell>
        <cdk-cell *cdkCellDef="let row"> {{row.a}}</cdk-cell>
      </ng-container>

      <cdk-header-row *cdkHeaderRowDef="undefinedColumns" />
      <cdk-row *cdkRowDef="let row; columns: undefinedColumns" />
    </cdk-table>
  `,
  imports: [CdkTableModule],
  changeDetection: ChangeDetectionStrategy.Eager,
})
class UndefinedColumnsCdkTableApp {
  undefinedColumns: string[] | undefined;
  dataSource = new FakeDataSource();
}

@Component({
  template: `
    <cdk-table [dataSource]="dataSource">
      <ng-container cdkColumnDef="column_a">
        <cdk-header-cell *cdkHeaderCellDef> Column A</cdk-header-cell>
        <cdk-cell *cdkCellDef="let row; let first = first;
                               let last = last; let even = even; let odd = odd"
                  [class]="{
                    'custom-cell-class-first': enableCellContextClasses && first,
                    'custom-cell-class-last': enableCellContextClasses && last,
                    'custom-cell-class-even': enableCellContextClasses && even,
                    'custom-cell-class-odd': enableCellContextClasses && odd
                  }">
          {{row.a}}
        </cdk-cell>
      </ng-container>
      <cdk-header-row *cdkHeaderRowDef="columnsToRender" />
      <cdk-row *cdkRowDef="let row; columns: columnsToRender;
                           let first = first; let last = last; let even = even; let odd = odd"
               [class]="{
                 'custom-row-class-first': enableRowContextClasses && first,
                 'custom-row-class-last': enableRowContextClasses && last,
                 'custom-row-class-even': enableRowContextClasses && even,
                 'custom-row-class-odd': enableRowContextClasses && odd
               }" />
    </cdk-table>
  `,
  imports: [CdkTableModule],
  changeDetection: ChangeDetectionStrategy.Eager,
})
class RowContextCdkTableApp {
  dataSource = new FakeDataSource();
  columnsToRender = ['column_a'];
  enableRowContextClasses = false;
  enableCellContextClasses = false;
}

@Component({
  selector: 'wrapper-table',
  template: `
    <cdk-table [dataSource]="dataSource">
      <ng-container cdkColumnDef="content_column_a">
        <cdk-header-cell *cdkHeaderCellDef> Content Column A </cdk-header-cell>
        <cdk-cell *cdkCellDef="let row"> {{row.a}} </cdk-cell>
      </ng-container>
      <ng-container cdkColumnDef="content_column_b">
        <cdk-header-cell *cdkHeaderCellDef> Content Column B </cdk-header-cell>
        <cdk-cell *cdkCellDef="let row"> {{row.b}} </cdk-cell>
      </ng-container>

      <cdk-row *cdkRowDef="let row; columns: columns" />
      <div *cdkNoDataRow>No data</div>
    </cdk-table>
  `,
  imports: [CdkTableModule],
  changeDetection: ChangeDetectionStrategy.Eager,
})
class WrapperCdkTableApp<T> implements AfterContentInit {
  @ContentChildren(CdkColumnDef, {descendants: false}) columnDefs!: QueryList<CdkColumnDef>;
  @ContentChild(CdkHeaderRowDef) headerRowDef!: CdkHeaderRowDef;
  @ContentChildren(CdkRowDef, {descendants: false}) rowDefs!: QueryList<CdkRowDef<T>>;
  @ContentChild(CdkNoDataRow) noDataRow!: CdkNoDataRow;

  @ViewChild(CdkTable, {static: true}) table!: CdkTable<T>;

  @Input() columns!: string[];
  @Input() dataSource!: DataSource<T>;

  ngAfterContentInit() {
    // Register the content's column, row, and header row definitions.
    this.columnDefs.forEach(columnDef => this.table.addColumnDef(columnDef));
    this.rowDefs.forEach(rowDef => this.table.addRowDef(rowDef));
    this.table.addHeaderRowDef(this.headerRowDef);
    this.table.setNoDataRow(this.noDataRow);
  }
}

@Component({
  template: `
    <wrapper-table [dataSource]="dataSource" [columns]="columnsToRender">
      <ng-container cdkColumnDef="injected_column_a">
        <cdk-header-cell *cdkHeaderCellDef> Injected Column A </cdk-header-cell>
        <cdk-cell *cdkCellDef="let row"> {{row.a}} </cdk-cell>
      </ng-container>
      <ng-container cdkColumnDef="injected_column_b">
        <cdk-header-cell *cdkHeaderCellDef> Injected Column B </cdk-header-cell>
        <cdk-cell *cdkCellDef="let row"> {{row.b}} </cdk-cell>
      </ng-container>

      <!-- Only used for the 'when' row, the first row -->
      <ng-container cdkColumnDef="special_column">
        <cdk-cell *cdkCellDef="let row"> injected row with when predicate </cdk-cell>
      </ng-container>

      <cdk-header-row *cdkHeaderRowDef="columnsToRender" />
      <cdk-row class="first-row" *cdkRowDef="let row; columns: ['special_column']; when: firstRow" />
    </wrapper-table>
  `,
  imports: [CdkTableModule, WrapperCdkTableApp],
  changeDetection: ChangeDetectionStrategy.Eager,
})
class OuterTableApp {
  dataSource = new FakeDataSource();
  columnsToRender = [
    'content_column_a',
    'content_column_b',
    'injected_column_a',
    'injected_column_b',
  ];

  firstRow = (i: number) => i === 0;
}

@Component({
  template: `
    <table cdk-table [dataSource]="dataSource">
      <ng-container cdkColumnDef="column_a">
        <th cdk-header-cell *cdkHeaderCellDef> Column A</th>
        <td cdk-cell *cdkCellDef="let row"> {{row.a}}</td>
      </ng-container>

      <ng-container cdkColumnDef="column_b">
        <th cdk-header-cell *cdkHeaderCellDef> Column B</th>
        <td cdk-cell *cdkCellDef="let row"> {{row.b}}</td>
      </ng-container>

      <ng-container cdkColumnDef="column_c">
        <th cdk-header-cell *cdkHeaderCellDef> Column C</th>
        <td cdk-cell *cdkCellDef="let row"> {{row.c}}</td>
      </ng-container>

      <tr cdk-header-row *cdkHeaderRowDef="columnsToRender"></tr>
      <tr cdk-row *cdkRowDef="let row; columns: columnsToRender" class="customRowClass"></tr>
      <tr *cdkNoDataRow>
        <td>No data</td>
      </tr>
    </table>
  `,
  imports: [CdkTableModule],
  changeDetection: ChangeDetectionStrategy.Eager,
})
class NativeHtmlTableApp {
  dataSource = new FakeDataSource();
  columnsToRender = ['column_a', 'column_b', 'column_c'];

  @ViewChild(CdkTable) table!: CdkTable<TestData>;
}

@Component({
  template: `
    @if (showTable()) {
      <div (animate.leave)="leaveEvent = $event">
        <table cdk-table [dataSource]="dataSource">
          <ng-container cdkColumnDef="column_a">
            <th cdk-header-cell *cdkHeaderCellDef> Column A</th>
            <td cdk-cell *cdkCellDef="let row"> {{row.a}}</td>
            <td cdk-footer-cell *cdkFooterCellDef> Footer A</td>
          </ng-container>

          <tr cdk-header-row *cdkHeaderRowDef="columnsToRender"></tr>
          <tr cdk-row *cdkRowDef="let row; columns: columnsToRender"></tr>
          <tr cdk-footer-row *cdkFooterRowDef="columnsToRender"></tr>
        </table>
      </div>
    }
  `,
  imports: [CdkTableModule],
  changeDetection: ChangeDetectionStrategy.Eager,
})
class TableInsideLeaveAnimationApp {
  dataSource = new FakeDataSource();
  columnsToRender = ['column_a'];
  showTable = signal(true);
  leaveEvent?: AnimationCallbackEvent;
}

@Component({
  template: `
    <table cdk-table [dataSource]="dataSource">
      <ng-container cdkColumnDef="column_a">
        <th cdk-header-cell *cdkHeaderCellDef> Column A</th>
        <td cdk-cell *cdkCellDef="let row">{{row.a}}</td>
      </ng-container>

      <ng-container cdkColumnDef="column_b">
        <th cdk-header-cell *cdkHeaderCellDef> Column B</th>
        <td cdk-cell *cdkCellDef="let row">
          <table cdk-table [dataSource]="dataSource">
            <ng-container cdkColumnDef="column_a">
              <th cdk-header-cell *cdkHeaderCellDef> Column A</th>
              <td cdk-cell *cdkCellDef="let row"> {{row.a}}</td>
            </ng-container>

            <ng-container cdkColumnDef="column_b">
              <th cdk-header-cell *cdkHeaderCellDef> Column B</th>
              <td cdk-cell *cdkCellDef="let row"> {{row.b}}</td>
            </ng-container>

            <ng-container cdkColumnDef="column_c">
              <th cdk-header-cell *cdkHeaderCellDef> Column C</th>
              <td cdk-cell *cdkCellDef="let row"> {{row.c}}</td>
            </ng-container>

            <tr cdk-header-row *cdkHeaderRowDef="columnsToRender"></tr>
            <tr cdk-row *cdkRowDef="let row; columns: columnsToRender" class="customRowClass"></tr>
          </table>
        </td>
      </ng-container>

      <ng-container cdkColumnDef="column_c">
        <th cdk-header-cell *cdkHeaderCellDef> Column C</th>
        <td cdk-cell *cdkCellDef="let row">{{row.c}}</td>
      </ng-container>

      <tr cdk-header-row *cdkHeaderRowDef="columnsToRender"></tr>
      <tr cdk-row *cdkRowDef="let row; columns: columnsToRender" class="customRowClass"></tr>
    </table>
  `,
  imports: [CdkTableModule],
  changeDetection: ChangeDetectionStrategy.Eager,
})
class NestedHtmlTableApp {
  dataSource = new FakeDataSource();
  columnsToRender = ['column_a', 'column_b', 'column_c'];
}

@Component({
  template: `
    <table cdk-table [dataSource]="dataSource">
      <ng-container cdkColumnDef="column_a">
        <th cdk-header-cell *cdkHeaderCellDef> Column A</th>
        <td cdk-cell *cdkCellDef="let row"> {{row.a}}</td>
      </ng-container>

      <ng-container cdkColumnDef="column_b">
        <th cdk-header-cell *cdkHeaderCellDef> Column B</th>
        <td cdk-cell *cdkCellDef="let row"> {{row.b}}</td>
      </ng-container>

      <ng-container cdkColumnDef="column_c">
        <th cdk-header-cell *cdkHeaderCellDef> Column C</th>
        <td cdk-cell *cdkCellDef="let row"> {{row.c}}</td>
      </ng-container>

      <tr cdk-row *cdkRowDef="let row; columns: columnsToRender" class="customRowClass"></tr>
    </table>
  `,
  imports: [CdkTableModule],
  changeDetection: ChangeDetectionStrategy.Eager,
})
class NativeTableWithNoHeaderOrFooterRows {
  dataSource = new FakeDataSource();
  columnsToRender = ['column_a', 'column_b', 'column_c'];

  @ViewChild(CdkTable) table!: CdkTable<TestData>;
}

@Component({
  template: `
    <table cdk-table [dataSource]="dataSource">
      <caption>Very important data</caption>
      <ng-container cdkColumnDef="column_a">
        <th cdk-header-cell *cdkHeaderCellDef> Column A</th>
        <td cdk-cell *cdkCellDef="let row"> {{row.a}}</td>
      </ng-container>

      <tr cdk-header-row *cdkHeaderRowDef="columnsToRender"></tr>
      <tr cdk-row *cdkRowDef="let row; columns: columnsToRender" class="customRowClass"></tr>
    </table>
  `,
  imports: [CdkTableModule],
  changeDetection: ChangeDetectionStrategy.Eager,
})
class NativeHtmlTableWithCaptionApp {
  dataSource = new FakeDataSource();
  columnsToRender = ['column_a'];

  @ViewChild(CdkTable) table!: CdkTable<TestData>;
}

@Component({
  template: `
    <table cdk-table [dataSource]="dataSource">
      <colgroup>
        <col>
      </colgroup>
      <col>
      <ng-container cdkColumnDef="column_a">
        <th cdk-header-cell *cdkHeaderCellDef> Column A</th>
        <td cdk-cell *cdkCellDef="let row"> {{row.a}}</td>
      </ng-container>
      <ng-container cdkColumnDef="column_b">
        <th cdk-header-cell *cdkHeaderCellDef> Column B</th>
        <td cdk-cell *cdkCellDef="let row"> {{row.b}}</td>
      </ng-container>

      <tr cdk-header-row *cdkHeaderRowDef="columnsToRender"></tr>
      <tr cdk-row *cdkRowDef="let row; columns: columnsToRender" class="customRowClass"></tr>
    </table>
  `,
  imports: [CdkTableModule],
  changeDetection: ChangeDetectionStrategy.Eager,
})
class NativeHtmlTableWithColgroupAndCol {
  dataSource = new FakeDataSource();
  columnsToRender = ['column_a', 'column_b'];

  @ViewChild(CdkTable) table!: CdkTable<TestData>;
}

@Component({
  // Note that we need the `@if` below in order to surface the issue we're testing for.
  template: `
    <cdk-table [dataSource]="dataSource">
      @if (true) {
        <ng-container cdkColumnDef="column_a">
          <cdk-header-cell *cdkHeaderCellDef> Column A</cdk-header-cell>
          <cdk-cell *cdkCellDef="let row"> {{row.a}}</cdk-cell>
        </ng-container>
      }

      <cdk-header-row *cdkHeaderRowDef="['column_a']" />
      <cdk-row *cdkRowDef="let row; columns: ['column_a']" />
    </cdk-table>
  `,
  imports: [CdkTableModule],
  changeDetection: ChangeDetectionStrategy.Eager,
})
class TableWithIndirectDescendantDefs {
  dataSource = new FakeDataSource();
}

@Component({
  selector: 'cdk-table-change-detection-on-push',
  template: `
    <table cdk-table [dataSource]="dataSource">
      <ng-container cdkColumnDef="column_a">
        <th cdk-header-cell *cdkHeaderCellDef> Column A</th>
        <td cdk-cell *cdkCellDef="let row"> {{row.a}}</td>
      </ng-container>

      <ng-container cdkColumnDef="column_b">
        <th cdk-header-cell *cdkHeaderCellDef> Column B</th>
        <td cdk-cell *cdkCellDef="let row"> {{row.b}}</td>
      </ng-container>

      <ng-container cdkColumnDef="column_c">
        <th cdk-header-cell *cdkHeaderCellDef> Column C</th>
        <td cdk-cell *cdkCellDef="let row"> {{row.c}}</td>
      </ng-container>

      <tr cdk-header-row *cdkHeaderRowDef="columnsToRender"></tr>
      <tr cdk-row *cdkRowDef="let row; columns: columnsToRender" class="customRowClass"></tr>
      <tr *cdkNoDataRow [attr.colspan]="columnsToRender.length">
        <td>No data</td>
      </tr>
    </table>
  `,
  imports: [CdkTableModule],
})
class NativeHtmlTableAppOnPush {
  @Input() dataSource!: FakeDataSource;
  columnsToRender = ['column_a', 'column_b', 'column_c'];
}

@Component({
  template: `
    <cdk-table-change-detection-on-push [dataSource]="dataSource" />
  `,
  imports: [NativeHtmlTableAppOnPush],
  changeDetection: ChangeDetectionStrategy.Eager,
})
class WrapNativeHtmlTableAppOnPush {
  dataSource = new FakeDataSource();
}

@Component({
  template: `
    <cdk-virtual-scroll-viewport class="scroll-container" [itemSize]="52">
      <table cdk-table [dataSource]="dataSource" [fixedLayout]="isFixedLayout()">
        <ng-container cdkColumnDef="column_a">
          <th cdk-header-cell *cdkHeaderCellDef>Column A</th>
          <td cdk-cell *cdkCellDef="let row"> {{row.a}}</td>
          <td cdk-footer-cell *cdkFooterCellDef>Footer A</td>
        </ng-container>

        <ng-container cdkColumnDef="column_b">
          <th cdk-header-cell *cdkHeaderCellDef>Column B</th>
          <td cdk-cell *cdkCellDef="let row"> {{row.b}}</td>
          <td cdk-footer-cell *cdkFooterCellDef>Footer B</td>
        </ng-container>

        <ng-container cdkColumnDef="column_c">
          <th cdk-header-cell *cdkHeaderCellDef>Column C</th>
          <td cdk-cell *cdkCellDef="let row"> {{row.c}}</td>
          <td cdk-footer-cell *cdkFooterCellDef>Footer C</td>
        </ng-container>

        <tr cdk-header-row *cdkHeaderRowDef="columnsToRender; sticky: true"></tr>
        <tr cdk-row *cdkRowDef="let row; columns: columnsToRender"></tr>
        <tr cdk-footer-row *cdkFooterRowDef="columnsToRender; sticky: true"></tr>
      </table>
    </cdk-virtual-scroll-viewport>
  `,
  imports: [CdkTableModule, ScrollingModule],
  styles: `
    .scroll-container {
      height: 300px;
      overflow: auto;
    }
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
})
class TableWithVirtualScroll {
  @ViewChild(CdkTable) table!: CdkTable<TestData>;
  @ViewChild(CdkVirtualScrollViewport) viewport!: CdkVirtualScrollViewport;
  dataSource = new FakeDataSource();
  columnsToRender = ['column_a', 'column_b', 'column_c'];
  isFixedLayout = signal(true);

  constructor() {
    this.dataSource.addData(2000);
  }
}

@Component({
  template: `
    <cdk-virtual-scroll-viewport [itemSize]="52">
      <table cdk-table [dataSource]="dataSource" [fixedLayout]="isFixedLayout()">
        <ng-container cdkColumnDef="column_a">
          <td cdk-cell *cdkCellDef="let row"> {{row.a}}</td>
        </ng-container>

        <tr cdk-row *cdkRowDef="let row; columns: ['column_a']"></tr>
        <tr cdk-row *cdkRowDef="let row; columns: ['column_b']; when: predicate"></tr>
      </table>
    </cdk-virtual-scroll-viewport>
  `,
  imports: [CdkTableModule, ScrollingModule],
  changeDetection: ChangeDetectionStrategy.Eager,
})
class TableWithVirtualScrollAndMultipleDefinitions extends TableWithVirtualScroll {
  predicate = () => true;
}

@Component({
  template: `
    <cdk-virtual-scroll-viewport [itemSize]="52">
      @if (showTable()) {
        <table cdk-table [dataSource]="dataSource">
          <ng-container cdkColumnDef="column_a">
            <td cdk-cell *cdkCellDef="let row"> {{row.a}}</td>
          </ng-container>

          <tr cdk-row *cdkRowDef="let row; columns: ['column_a']"></tr>
        </table>
      }
    </cdk-virtual-scroll-viewport>
  `,
  imports: [CdkTableModule, ScrollingModule],
  changeDetection: ChangeDetectionStrategy.Eager,
})
class ConditionalTableWithVirtualScroll extends TableWithVirtualScroll {
  showTable = signal(true);
}

@Component({
  template: `
    <cdk-virtual-scroll-viewport itemSize="100" style="height: 200px; width: 400px">
      <div
        *cdkVirtualFor="let group of groups"
        class="table-group"
        style="height: 100px"
        [attr.data-group]="group.id">
        <table cdk-table [dataSource]="group.rows">
          <ng-container cdkColumnDef="value">
            <td cdk-cell *cdkCellDef="let row">{{row}}</td>
          </ng-container>
          <tr cdk-row *cdkRowDef="let row; columns: ['value']"></tr>
        </table>
      </div>
    </cdk-virtual-scroll-viewport>
  `,
  imports: [CdkTableModule, ScrollingModule],
  changeDetection: ChangeDetectionStrategy.Eager,
})
class TablesInsideVirtualScrollItems {
  @ViewChild(CdkVirtualScrollViewport) viewport!: CdkVirtualScrollViewport;
  groups = Array.from({length: 100}, (_, id) => ({
    id,
    rows: Array.from({length: 3}, (_, row) => `group ${id}, row ${row}`),
  }));
}

function getElements(element: Element, query: string): HTMLElement[] {
  return [].slice.call(element.querySelectorAll(query));
}

function getHeaderRows(tableElement: Element): HTMLElement[] {
  return [].slice.call(tableElement.querySelectorAll('.cdk-header-row'))!;
}

function getFooterRows(tableElement: Element): HTMLElement[] {
  return [].slice.call(tableElement.querySelectorAll('.cdk-footer-row'))!;
}

function getRows(tableElement: Element): HTMLElement[] {
  return getElements(tableElement, '.cdk-row');
}

function getCells(row: Element): HTMLElement[] {
  if (!row) {
    return [];
  }

  let cells = getElements(row, 'cdk-cell');
  if (!cells.length) {
    cells = getElements(row, 'td.cdk-cell');
  }

  return cells;
}

function getHeaderCells(headerRow: Element): HTMLElement[] {
  let cells = getElements(headerRow, 'cdk-header-cell');
  if (!cells.length) {
    cells = getElements(headerRow, 'th.cdk-header-cell');
  }

  return cells;
}

function getFooterCells(footerRow: Element): HTMLElement[] {
  let cells = getElements(footerRow, 'cdk-footer-cell');
  if (!cells.length) {
    cells = getElements(footerRow, 'td.cdk-footer-cell');
  }

  return cells;
}

function getActualTableContent(tableElement: Element): string[][] {
  let actualTableContent: Element[][] = [];
  getHeaderRows(tableElement).forEach(row => {
    actualTableContent.push(getHeaderCells(row));
  });

  // Check data row cells
  const rows = getRows(tableElement).map(row => getCells(row));
  actualTableContent = actualTableContent.concat(rows);

  getFooterRows(tableElement).forEach(row => {
    actualTableContent.push(getFooterCells(row));
  });

  // Convert the nodes into their text content;
  return actualTableContent.map(row => row.map(cell => cell.textContent!.trim()));
}

export function expectTableToMatchContent(tableElement: Element, expected: any[]) {
  const missedExpectations: string[] = [];
  function checkCellContent(actualCell: string, expectedCell: string) {
    if (actualCell !== expectedCell) {
      missedExpectations.push(`Expected cell contents to be ${expectedCell} but was ${actualCell}`);
    }
  }

  const actual = getActualTableContent(tableElement);

  // Make sure the number of rows match
  if (actual.length !== expected.length) {
    missedExpectations.push(`Expected ${expected.length} total rows but got ${actual.length}`);
    fail(missedExpectations.join('\n'));
  }

  actual.forEach((row, rowIndex) => {
    const expectedRow = expected[rowIndex];

    // Make sure the number of cells match
    if (row.length !== expectedRow.length) {
      missedExpectations.push(`Expected ${expectedRow.length} cells in row but got ${row.length}`);
      fail(missedExpectations.join('\n'));
    }

    row.forEach((actualCell, cellIndex) => {
      const expectedCell = expectedRow ? expectedRow[cellIndex] : null;
      checkCellContent(actualCell, expectedCell);
    });
  });

  if (missedExpectations.length) {
    fail(missedExpectations.join('\n'));
  }
}
