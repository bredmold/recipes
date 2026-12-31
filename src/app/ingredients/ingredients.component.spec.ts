import { ComponentFixture, TestBed } from '@angular/core/testing';

import { CustomUnitsDialog, IngredientsComponent } from './ingredients.component';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatListModule } from '@angular/material/list';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatSelectModule } from '@angular/material/select';
import { ReactiveFormsModule } from '@angular/forms';
import { QuantityUnitInformation, Recipe, RecipeAmount, RecipeIngredient, UnitsKind } from '../types/recipe';
import { MatDialogModule } from '@angular/material/dialog';
import { HarnessLoader } from '@angular/cdk/testing';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { MatSelectHarness } from '@angular/material/select/testing';
import { MatDialogHarness } from '@angular/material/dialog/testing';
import { MatInputHarness } from '@angular/material/input/testing';
import { MatButtonHarness } from '@angular/material/button/testing';

describe('IngredientsComponent', () => {
  let component: IngredientsComponent;
  let fixture: ComponentFixture<IngredientsComponent>;
  let loader: HarnessLoader;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [IngredientsComponent, CustomUnitsDialog],
      imports: [
        NoopAnimationsModule,
        MatToolbarModule,
        MatListModule,
        MatFormFieldModule,
        MatInputModule,
        MatTooltipModule,
        MatSelectModule,
        ReactiveFormsModule,
        MatDialogModule,
      ],
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(IngredientsComponent);
    component = fixture.componentInstance;
    component.recipe = new Recipe('title', 'desc', [], [], []);
    fixture.detectChanges();

    loader = TestbedHarnessEnvironment.documentRootLoader(fixture);
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should report empty ingredients list', () => {
    expect(component.ingredients()).toEqual([]);
  });

  it('should add an ingredient', () => {
    component.addIngredient(0);
    expect(component.ingredients()).toHaveSize(1);
  });

  it('should add multiple ingredients', () => {
    component.addIngredient(0);
    const id1 = component.ingredients()[0].id;

    component.addIngredient(0);
    const id2 = component.ingredients()[0].id;

    expect(id2).not.toEqual(id1);

    const ids: string[] = component.ingredients().map((i) => i.id);
    expect(ids).toEqual([id2, id1]);
  });

  it('should remove an ingredient', () => {
    component.addIngredient(0);
    component.removeIngredient(component.ingredients()[0].id);

    expect(component.ingredients()).toHaveSize(0);
  });

  it('should adjust the volume amount', () => {
    component.addIngredient(0);
    fixture.detectChanges();

    const volumeAmountId = `volume-amount-${component.ingredients()[0].id}`;

    const inputElement: HTMLInputElement = window.document.getElementById(volumeAmountId) as HTMLInputElement;
    inputElement.value = '1';
    inputElement.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(component.ingredients()[0].recipeAmount.quantity).toBe(1);
  });

  it('should adjust the ingredient name', () => {
    component.addIngredient(0);
    fixture.detectChanges();

    const ingredientNameId = `ingredient-name-${component.ingredients()[0].id}`;

    const inputElement: HTMLInputElement = window.document.getElementById(ingredientNameId) as HTMLInputElement;
    inputElement.value = 'test ingredient';
    inputElement.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(component.ingredients()[0].name).toBe('test ingredient');
  });

  it('should select pre-defined units', () => {
    component.addIngredient(0);
    fixture.detectChanges();

    const ingredient = component.ingredients()[0];

    component.selectUnits(ingredient.id, 'us-weight-oz');

    expect(ingredient.recipeAmount.units).toBe('us-weight-oz');
  });

  it('should save a new custom unit', () => {
    const unitId = component.saveCustomUnit('name', 'abbr');

    expect(unitId.length).toBe(36);
    expect(component.customMapping).toHaveSize(1);
    expect(component.recipe?.customUnits).toEqual([
      {
        id: unitId,
        kind: UnitsKind.Arbitrary,
        name: 'name',
        abbreviation: 'abbr',
        conversionFactor: 1,
      },
    ]);
  });

  it('should return an existing custom unit', () => {
    const unitId = component.saveCustomUnit('name', 'abbr');
    const secondUnitId = component.saveCustomUnit('name', 'abbr');
    expect(secondUnitId).toBe(unitId);
  });

  it('should open the custom units dialog', async () => {
    component.recipe = new Recipe(
      'test',
      'desc',
      [],
      [new RecipeIngredient('ingredient', 'desc', new RecipeAmount(1, 'us-volume-tsp'))],
      [],
    );

    const select = await loader.getHarness(MatSelectHarness);
    await select.clickOptions({ selector: '.new-custom-unit' });

    const dialog = await loader.getHarness(MatDialogHarness);
    expect(dialog).toBeDefined();
  });

  it('should revert changes if the new unit is invalid', async () => {
    component.recipe = new Recipe(
      'test',
      'desc',
      [],
      [new RecipeIngredient('ingredient', 'desc', new RecipeAmount(1, 'us-volume-tsp'))],
      [],
    );

    const select = await loader.getHarness(MatSelectHarness);
    await select.clickOptions({ selector: '.new-custom-unit' });
    const dialog = await loader.getHarness(MatDialogHarness);
    const okButton = await dialog.getHarness(MatButtonHarness.with({ text: 'Ok' }));
    await okButton.click();
    expect(component.recipe.ingredients[0].recipeAmount.units).toEqual('us-volume-tsp');
  });

  it('should restore previous units after closing the units dialog', async () => {
    component.recipe = new Recipe(
      'test',
      'desc',
      [],
      [new RecipeIngredient('ingredient', 'desc', new RecipeAmount(1, 'us-volume-tsp'))],
      [],
    );

    const select = await loader.getHarness(MatSelectHarness);
    await select.clickOptions({ selector: '.new-custom-unit' });
    const dialog = await loader.getHarness(MatDialogHarness);

    expect(component.recipe.ingredients[0].recipeAmount.units).not.toEqual('us-volume-tsp');
    await dialog.close();

    expect(component.recipe.ingredients[0].recipeAmount.units).toEqual('us-volume-tsp');
  });

  it('should save custom units after filling in the dialog', async () => {
    component.recipe = new Recipe(
      'test',
      'desc',
      [],
      [new RecipeIngredient('ingredient', 'desc', new RecipeAmount(1, 'us-volume-tsp'))],
      [],
    );

    const select = await loader.getHarness(MatSelectHarness);
    await select.clickOptions({ selector: '.new-custom-unit' });

    const dialog = await loader.getHarness(MatDialogHarness);

    const nameInput = await dialog.getHarness(MatInputHarness.with({ selector: '[name=custom-unit-name]' }));
    await nameInput.setValue('test unit');

    const okButton = await dialog.getHarness(MatButtonHarness.with({ text: 'Ok' }));
    await okButton.click();

    expect(component.recipe.customUnits).toHaveSize(1);
    expect(component.recipe.ingredients[0].recipeAmount.units).toEqual(component.recipe.customUnits[0].id);
  });

  describe('with custom units in the recipe', () => {
    const pinch = new QuantityUnitInformation('custom-pinch', UnitsKind.Arbitrary, 'Pinch', 'pinch', 1);

    beforeEach(() => {
      component.recipe = new Recipe(
        'test',
        'desc',
        [],
        [new RecipeIngredient('salt', 'desc', new RecipeAmount(1, pinch.id))],
        [pinch],
      );
      fixture.detectChanges();
    });

    it('should list the custom units of the recipe', async () => {
      expect(component.customMapping.map((mapping) => mapping.unit.id)).toEqual([pinch.id]);

      const select = await loader.getHarness(MatSelectHarness);
      await select.open();

      const optionTexts = await Promise.all((await select.getOptions()).map((option) => option.getText()));
      expect(optionTexts).toContain('Pinch');
    });

    it('should display the custom unit of an ingredient', async () => {
      const select = await loader.getHarness(MatSelectHarness);
      expect(await select.getValueText()).toContain('Pinch');
      expect(component.recipe?.ingredients[0].recipeAmount.units).toBe(pinch.id);
    });

    it('should update the custom units when the recipe changes', () => {
      expect(component.customMapping).toHaveSize(1);

      component.recipe = new Recipe('other', 'desc', [], [], []);
      fixture.detectChanges();

      expect(component.customMapping).toHaveSize(0);
    });
  });

  describe('input validation', () => {
    let ingredientId: string;

    beforeEach(() => {
      component.addIngredient(0);
      fixture.detectChanges();
      ingredientId = component.ingredients()[0].id;
    });

    function typeInto(elementId: string, value: string) {
      const input = window.document.getElementById(elementId) as HTMLInputElement;
      input.value = value;
      input.dispatchEvent(new Event('input'));
      fixture.detectChanges();
    }

    it('should flag a new ingredient until it has a name', () => {
      expect(component.ingredients()[0].name).toBe('');
      expect(component.recipe?.hasErrors()).toBeTrue();
      expect(window.document.querySelector('mat-error')?.textContent).toContain('Name is required');

      typeInto(`ingredient-name-${ingredientId}`, 'salt');
      expect(component.recipe?.hasErrors()).toBeFalse();
      expect(window.document.querySelector('mat-error')).toBeNull();
    });

    it('should reject a zero or negative quantity', () => {
      typeInto(`ingredient-name-${ingredientId}`, 'salt');
      expect(component.recipe?.hasErrors()).toBeFalse();

      typeInto(`volume-amount-${ingredientId}`, '-1');

      expect(component.recipe?.hasErrors()).toBeTrue();
      expect(window.document.querySelector('mat-error')?.textContent).toContain('Quantity must be greater than zero');

      typeInto(`volume-amount-${ingredientId}`, '0');
      expect(component.recipe?.hasErrors()).toBeTrue();

      typeInto(`volume-amount-${ingredientId}`, '2.5');
      expect(component.recipe?.hasErrors()).toBeFalse();
      expect(component.ingredients()[0].recipeAmount.quantity).toBe(2.5);
      expect(window.document.querySelector('mat-error')).toBeNull();
    });

    it('should reject an empty quantity', () => {
      typeInto(`ingredient-name-${ingredientId}`, 'salt');
      expect(window.document.querySelector('mat-error')).toBeNull();

      typeInto(`volume-amount-${ingredientId}`, '');

      expect(component.recipe?.hasErrors()).toBeTrue();
      expect(window.document.querySelector('mat-error')?.textContent).toContain('Quantity must be greater than zero');
    });

    it('should reject a blank ingredient name', () => {
      typeInto(`ingredient-name-${ingredientId}`, '   ');

      expect(component.recipe?.hasErrors()).toBeTrue();
      expect(window.document.querySelector('mat-error')?.textContent).toContain('Name is required');

      typeInto(`ingredient-name-${ingredientId}`, 'salt');
      expect(component.recipe?.hasErrors()).toBeFalse();
      expect(component.ingredients()[0].name).toBe('salt');
      expect(window.document.querySelector('mat-error')).toBeNull();
    });

    it('should forget the errors of a removed ingredient', () => {
      typeInto(`ingredient-name-${ingredientId}`, '');
      expect(component.recipe?.hasErrors()).toBeTrue();

      component.removeIngredient(ingredientId);
      expect(component.recipe?.hasErrors()).toBeFalse();
    });

    it('should flag an invalid quantity that was loaded with the recipe', () => {
      component.recipe = new Recipe(
        'test',
        'desc',
        [],
        [new RecipeIngredient('salt', '', new RecipeAmount(0, 'us-volume-tsp'))],
        [],
      );
      fixture.detectChanges();

      expect(component.recipe?.hasErrors()).toBeTrue();
    });
  });
});
