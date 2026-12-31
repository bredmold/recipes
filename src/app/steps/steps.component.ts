import { Component, Input } from '@angular/core';
import { Recipe, RecipeIngredient, RecipeStep } from '../types/recipe';
import { MatSelectChange } from '@angular/material/select';
import { CdkDragDrop, moveItemInArray } from '@angular/cdk/drag-drop';
import { FormControl } from '@angular/forms';
import { MarkdownService } from '../services/markdown.service';
import { alwaysErrorStateMatcher, notBlank } from '../recipe-editor/editor-validators';

@Component({
  selector: 'app-steps',
  templateUrl: './steps.component.html',
  styleUrls: ['./steps.component.sass'],
  standalone: false,
})
export class StepsComponent {
  @Input() recipe?: Recipe;
  private stepToPreview?: string;

  constructor(readonly markdownService: MarkdownService) {}

  private static readonly DESCRIPTION_ERROR_PREFIX = 'step-description-';

  /** Show validation errors as soon as a field is invalid, see `alwaysErrorStateMatcher` */
  readonly editorErrorState = alwaysErrorStateMatcher;

  private readonly descriptionControls = new Map<string, FormControl<string | null>>();

  /**
   * The form control for a step's description. The control is shared between
   * change detection passes, and updates the recipe as well as the recipe's error
   * state (which disables saving) whenever the description changes.
   */
  descriptionControl(step: RecipeStep): FormControl<string | null> {
    let control = this.descriptionControls.get(step.id);
    if (!control) {
      const errorKey = StepsComponent.DESCRIPTION_ERROR_PREFIX + step.id;
      const created = new FormControl<string | null>(step.description, notBlank);
      created.updateValueAndValidity({ emitEvent: false });
      created.valueChanges.subscribe((description) => {
        step.description = description ?? '';
        this.syncRecipeError(errorKey, created);
      });
      this.descriptionControls.set(step.id, created);
      this.syncRecipeError(errorKey, created);
      return created;
    }
    return control;
  }

  /** An invalid step makes the whole recipe invalid, which disables saving */
  private syncRecipeError(errorKey: string, control: FormControl<unknown>) {
    if (!this.recipe) return;
    if (control.invalid) {
      this.recipe.registerError(errorKey);
    } else {
      this.recipe.clearError(errorKey);
    }
  }

  steps(): RecipeStep[] {
    return this.recipe ? this.recipe.steps : [];
  }

  ingredients(): RecipeIngredient[] {
    return this.recipe ? this.recipe.ingredients : [];
  }

  initialStepIngredients(stepId: string): string[] {
    if (this.recipe) {
      const step = this.recipe.steps.find((s) => s.id === stepId);
      if (step) {
        return step.ingredients;
      }
    }

    return [];
  }

  stepIngredients(stepId: string, event: MatSelectChange) {
    if (this.recipe) {
      const step = this.recipe.steps.find((s) => s.id === stepId);
      if (step) {
        step.ingredients = event.value;
      }
    }
  }

  private static newStep() {
    return new RecipeStep('', []);
  }

  addStep(idx: number) {
    if (this.recipe) {
      this.recipe.steps.splice(idx, 0, StepsComponent.newStep());
    }
  }

  removeStep(stepId: string) {
    if (this.recipe) {
      this.recipe.steps = this.recipe.steps.filter((s) => s.id != stepId);
      this.descriptionControls.delete(stepId);
      this.recipe.clearError(StepsComponent.DESCRIPTION_ERROR_PREFIX + stepId);
    }
  }

  dropStep(event: CdkDragDrop<string>) {
    if (this.recipe) {
      moveItemInArray(this.recipe.steps, event.previousIndex, event.currentIndex);
    }
  }

  shouldPreview(stepId: string): boolean {
    return stepId === this.stepToPreview;
  }

  togglePreview(stepId: string): void {
    if (this.stepToPreview === stepId) {
      this.stepToPreview = undefined;
    } else {
      this.stepToPreview = stepId;
    }
  }

  previewButtonColor(stepId: string): string {
    return stepId === this.stepToPreview ? 'accent' : 'primary';
  }
}
