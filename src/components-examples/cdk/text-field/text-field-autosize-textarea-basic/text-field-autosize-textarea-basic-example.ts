import {TextFieldModule} from '@angular/cdk/text-field';
import {Component} from '@angular/core';

/** @title Basic auto-resizing textarea */
@Component({
  selector: 'text-field-autosize-textarea-basic-example',
  templateUrl: './text-field-autosize-textarea-basic-example.html',
  styleUrl: './text-field-autosize-textarea-basic-example.css',
  imports: [TextFieldModule],
})
export class TextFieldAutosizeTextareaBasicExample {}
