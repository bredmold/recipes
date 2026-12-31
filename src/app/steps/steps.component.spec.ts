import { ComponentFixture, TestBed } from '@angular/core/testing';

import { StepsComponent } from './steps.component';
import { AppComponent } from '../app.component';
import { IngredientsComponent } from '../ingredients/ingredients.component';
import { RecipeEditorComponent } from '../recipe-editor/recipe-editor.component';
import { BrowserModule } from '@angular/platform-browser';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatListModule } from '@angular/material/list';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatSelectModule } from '@angular/material/select';
import { ReactiveFormsModule } from '@angular/forms';
import { Recipe, RecipeAmount, RecipeIngredient, RecipeStep } from '../types/recipe';
import { MatSelectHarness } from '@angular/material/select/testing';
import { HarnessLoader } from '@angular/cdk/testing';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { CdkDragDrop } from '@angular/cdk/drag-drop';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonHarness } from '@angular/material/button/testing';
import { MatInputHarness } from '@angular/material/input/testing';

describe('StepsComponent', () => {
  let recipe: Recipe;
  let component: StepsComponent;
  let fixture: ComponentFixture<StepsComponent>;
  let loader: HarnessLoader;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [AppComponent, IngredientsComponent, StepsComponent, RecipeEditorComponent],
      imports: [
        BrowserModule,
        MatButtonModule,
        MatFormFieldModule,
        MatInputModule,
        MatListModule,
        MatSelectModule,
        MatToolbarModule,
        MatTooltipModule,
        NoopAnimationsModule,
        ReactiveFormsModule,
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(StepsComponent);
    loader = TestbedHarnessEnvironment.loader(fixture);
    component = fixture.componentInstance;
    component.recipe = new Recipe('title', 'desc', [], [], []);
    recipe = component.recipe;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should report empty ingredients list', () => {
    expect(component.ingredients()).toHaveSize(0);
  });

  it('should report empty steps list', () => {
    expect(component.steps()).toHaveSize(0);
  });

  it('should add a step', () => {
    component.addStep(0);

    expect(component.steps()).toHaveSize(1);
  });

  it('should add multiple steps', () => {
    component.addStep(0);
    const id1 = component.steps()[0].id;

    component.addStep(0);
    const id2 = component.steps()[0].id;

    expect(id2).not.toEqual(id1);

    const stepIds = component.steps().map((s) => s.id);
    expect(stepIds).toEqual([id2, id1]);
  });

  it('should remove the desired step', () => {
    component.addStep(0);
    component.addStep(0);

    const stepIds = component.steps().map((s) => s.id);

    component.removeStep(stepIds[1]);

    const afterStepIds = component.steps().map((s) => s.id);
    expect(afterStepIds).toEqual([stepIds[0]]);
  });

  it('should return nothing for a step with no ingredients', () => {
    component.addStep(0);
    const ingredientIds = component.initialStepIngredients(component.steps()[0].id);
    expect(ingredientIds).toEqual([]);
  });

  it('should return nothing for a non-existent step', () => {
    const ingredientIds = component.initialStepIngredients('nope');
    expect(ingredientIds).toEqual([]);
  });

  it('should adjust step description', () => {
    component.addStep(0);
    fixture.detectChanges();

    const stepDescriptionId = `step-description-${component.steps()[0].id}`;
    const inputElement: HTMLInputElement = window.document.getElementById(stepDescriptionId) as HTMLInputElement;
    inputElement.value = 'desc';
    inputElement.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(component.steps()[0].description).toEqual('desc');
  });

  it('should adjust the step ingredients', async () => {
    component.addStep(0);
    recipe.ingredients = [new RecipeIngredient('ingredient', '', new RecipeAmount(1, 'us-volume-cup'))];
    fixture.detectChanges();

    const stepId = component.steps()[0].id;
    const ingredientId = component.ingredients()[0].id;

    const selectHarness: MatSelectHarness = await loader.getHarness(MatSelectHarness);
    await selectHarness.clickOptions();

    const stepIngredientIds = component.initialStepIngredients(stepId);
    expect(stepIngredientIds).toEqual([ingredientId]);
  });

  it('should re-order steps on a drop event', async () => {
    component.addStep(0);
    component.addStep(0);

    const startingStepIds = component.recipe?.steps.map((s) => s.id) as string[];

    component.dropStep({
      previousIndex: 0,
      currentIndex: 1,
    } as CdkDragDrop<string>);

    await fixture.whenStable();

    const endingStepIds = component.recipe?.steps.map((s) => s.id) as string[];
    expect(endingStepIds).toEqual([startingStepIds[1], startingStepIds[0]]);
  });

  it('should show preview when requested', async () => {
    component.addStep(0);

    await fixture.whenStable();

    const textAreaHarness = await loader.getHarness(MatInputHarness.with({ selector: 'textarea' }));
    await textAreaHarness.setValue('description');

    const previewButtonHarness = await loader.getHarness(MatButtonHarness.with({ text: 'Preview' }));
    await previewButtonHarness.click();
    await fixture.whenStable();

    const previewElement = (fixture.componentRef.location.nativeElement as HTMLElement).querySelector('.preview');
    expect(previewElement).toBeTruthy();

    expect(previewElement?.innerHTML).toContain('description');
  });

  it('should dismiss preview when requested', async () => {
    component.addStep(0);
    (component.recipe as Recipe).steps[0].description = 'description';

    await fixture.whenStable();

    const previewButtonHarness = await loader.getHarness(MatButtonHarness.with({ text: 'Preview' }));
    await previewButtonHarness.click();
    await fixture.whenStable();

    const nativeElement = fixture.componentRef.location.nativeElement as HTMLElement;
    expect(nativeElement.querySelector('.preview')).toBeTruthy();

    await previewButtonHarness.click();

    expect(nativeElement.querySelector('.preview')).toBeFalsy();
  });

  describe('input validation', () => {
    let stepId: string;

    beforeEach(() => {
      component.addStep(0);
      fixture.detectChanges();
      stepId = component.steps()[0].id;
    });

    function typeInto(elementId: string, value: string) {
      const input = window.document.getElementById(elementId) as HTMLTextAreaElement;
      input.value = value;
      input.dispatchEvent(new Event('input'));
      fixture.detectChanges();
    }

    it('should accept a step description', () => {
      typeInto(`step-description-${stepId}`, 'Mix well');

      expect(component.recipe?.hasErrors()).toBeFalse();
      expect(window.document.querySelector('mat-error')).toBeNull();
    });

    it('should reject a blank step description', () => {
      typeInto(`step-description-${stepId}`, '   ');

      expect(component.recipe?.hasErrors()).toBeTrue();
      expect(window.document.querySelector('mat-error')?.textContent).toContain('Description is required');

      typeInto(`step-description-${stepId}`, 'Mix well');
      expect(component.recipe?.hasErrors()).toBeFalse();
      expect(component.steps()[0].description).toBe('Mix well');
      expect(window.document.querySelector('mat-error')).toBeNull();
    });

    it('should flag an empty description that was loaded with the recipe', () => {
      component.recipe = new Recipe('title', 'desc', [new RecipeStep('', [])], [], []);
      fixture.detectChanges();

      expect(component.recipe?.hasErrors()).toBeTrue();
    });

    it('should forget the errors of a removed step', () => {
      typeInto(`step-description-${stepId}`, '');
      expect(component.recipe?.hasErrors()).toBeTrue();

      component.removeStep(stepId);
      expect(component.recipe?.hasErrors()).toBeFalse();
    });
  });
});
