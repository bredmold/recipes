import { v4 as uuidv4 } from 'uuid';
import { Component, ElementRef, Inject, Input, ViewChild } from '@angular/core';
import { QuantityUnitInformation, Recipe, RecipeAmount, RecipeIngredient, UnitsKind } from '../types/recipe';
import { MAT_DIALOG_DATA, MatDialog, MatDialogRef } from '@angular/material/dialog';
import { MatOptionSelectionChange } from '@angular/material/core';
import { CdkDragDrop, moveItemInArray } from '@angular/cdk/drag-drop';
import { FormControl } from '@angular/forms';
import { alwaysErrorStateMatcher, notBlank, positiveQuantity } from '../recipe-editor/editor-validators';

interface CustomUnitsContext {
  readonly component: IngredientsComponent;
  readonly ingredientId: string;
  readonly currentUnitId: string;
}

/** A unit that can be selected from the units dropdown */
interface UnitOption {
  readonly unit: QuantityUnitInformation;
  readonly label: string;
}

@Component({
  selector: 'app-ingredients',
  templateUrl: './ingredients.component.html',
  styleUrls: ['./ingredients.component.sass'],
  standalone: false,
})
export class IngredientsComponent {
  @Input() recipe?: Recipe;

  private static readonly QUANTITY_ERROR_PREFIX = 'ingredient-quantity-';
  private static readonly NAME_ERROR_PREFIX = 'ingredient-name-';

  private static readonly TSP_UNIT = QuantityUnitInformation.byId('us-volume-tsp') as QuantityUnitInformation;
  readonly usVolumeMapping = QuantityUnitInformation.byKind(UnitsKind.UsVolume).map((unitsMeta) => ({
    unit: unitsMeta,
    label: `${unitsMeta.name} (${unitsMeta.abbreviation})`,
  }));
  readonly usWeightMapping = QuantityUnitInformation.byKind(UnitsKind.UsWeight).map((unitsMeta) => ({
    unit: unitsMeta,
    label: `${unitsMeta.name} (${unitsMeta.abbreviation})`,
  }));
  private customMappingSource?: Recipe;
  private customMappingCache: UnitOption[] = [];

  /**
   * Custom units are defined per recipe, and the recipe is only known once the
   * component's inputs are set. Build the list lazily instead of in a field
   * initializer, which runs before the recipe is available. The result is cached
   * so the option objects keep a stable identity across change detection passes.
   */
  get customMapping(): UnitOption[] {
    if (this.customMappingSource !== this.recipe) {
      this.customMappingSource = this.recipe;
      this.customMappingCache = this.buildCustomMapping();
    }
    return this.customMappingCache;
  }

  constructor(public dialog: MatDialog) {}

  /** Show validation errors as soon as a field is invalid, see `alwaysErrorStateMatcher` */
  readonly editorErrorState = alwaysErrorStateMatcher;

  private readonly quantityControls = new Map<string, FormControl<number | null>>();
  private readonly nameControls = new Map<string, FormControl<string | null>>();

  /**
   * The form control for an ingredient's quantity. The control is shared between
   * change detection passes, and updates the recipe as well as the recipe's error
   * state (which disables saving) whenever the quantity changes.
   */
  quantityControl(ingredient: RecipeIngredient): FormControl<number | null> {
    return this.controlFor(
      this.quantityControls,
      ingredient,
      IngredientsComponent.QUANTITY_ERROR_PREFIX,
      () => new FormControl<number | null>(ingredient.recipeAmount.quantity, positiveQuantity),
      (quantity) => {
        if (quantity !== null) ingredient.recipeAmount.quantity = quantity;
      },
    );
  }

  /** The form control for an ingredient's name, see `quantityControl` */
  nameControl(ingredient: RecipeIngredient): FormControl<string | null> {
    return this.controlFor(
      this.nameControls,
      ingredient,
      IngredientsComponent.NAME_ERROR_PREFIX,
      () => new FormControl<string | null>(ingredient.name, notBlank),
      (name) => {
        ingredient.name = name ?? '';
      },
    );
  }

  private controlFor<T>(
    cache: Map<string, FormControl<T>>,
    ingredient: RecipeIngredient,
    errorPrefix: string,
    create: () => FormControl<T>,
    applyValue: (value: T) => void,
  ): FormControl<T> {
    let control = cache.get(ingredient.id);
    if (!control) {
      const errorKey = errorPrefix + ingredient.id;
      const created = create();
      created.updateValueAndValidity({ emitEvent: false });
      created.valueChanges.subscribe((value) => {
        applyValue(value);
        this.syncRecipeError(errorKey, created);
      });
      cache.set(ingredient.id, created);
      this.syncRecipeError(errorKey, created);
      return created;
    }
    return control;
  }

  /** An invalid ingredient makes the whole recipe invalid, which disables saving */
  private syncRecipeError(errorKey: string, control: FormControl<unknown>) {
    if (!this.recipe) return;
    if (control.invalid) {
      this.recipe.registerError(errorKey);
    } else {
      this.recipe.clearError(errorKey);
    }
  }

  private forgetIngredient(ingredientId: string) {
    this.quantityControls.delete(ingredientId);
    this.nameControls.delete(ingredientId);
    if (this.recipe) {
      this.recipe.clearError(IngredientsComponent.QUANTITY_ERROR_PREFIX + ingredientId);
      this.recipe.clearError(IngredientsComponent.NAME_ERROR_PREFIX + ingredientId);
    }
  }

  private buildCustomMapping(): UnitOption[] {
    if (this.recipe) {
      return this.recipe.customUnits.map((custom) => ({
        unit: custom,
        label: custom.name,
      }));
    } else {
      return [] as UnitOption[];
    }
  }

  openCustomUnits(event: MatOptionSelectionChange, ingredientId: string) {
    if (event.isUserInput && this.recipe) {
      const ingredient = this.recipe.ingredients.find((i) => i.id == ingredientId);
      if (ingredient) {
        console.log(`new custom unit for ${ingredientId}`);
        this.dialog.open(CustomUnitsDialog, {
          data: {
            component: this,
            ingredientId: ingredientId,
            currentUnitId: ingredient.recipeAmount.units,
          },
        });
      }
    }
  }

  selectUnits(ingredientId: string, unitsId: string) {
    if (this.recipe) {
      const ingredient = this.recipe.ingredients.find((i) => i.id == ingredientId);
      if (ingredient) {
        ingredient.recipeAmount.units = unitsId;
      }
    }
  }

  saveCustomUnit(name: string, abbreviation: string): string {
    if (this.recipe && name.length > 0) {
      const existing = this.recipe.customUnits.find((u) => u.name === name);
      if (existing) {
        return existing.id;
      } else {
        const id = uuidv4();
        console.log(`Save custom unit: id=${id} name=${name} abbr=${abbreviation}`);
        this.recipe.customUnits.push({
          id: id,
          name: name,
          abbreviation: abbreviation.length > 0 ? abbreviation : name,
          kind: UnitsKind.Arbitrary,
          conversionFactor: 1,
        });
        this.customMappingCache = this.buildCustomMapping();
        return id;
      }
    }

    return '';
  }

  ingredients(): RecipeIngredient[] {
    return this.recipe ? this.recipe.ingredients : [];
  }

  removeIngredient(ingredientId: string) {
    if (this.recipe) {
      this.recipe.ingredients = this.recipe.ingredients.filter((i) => i.id != ingredientId);
      this.forgetIngredient(ingredientId);
    } else {
      console.warn('No active recipe');
    }
  }

  dropIngredient(event: CdkDragDrop<string>) {
    if (this.recipe) {
      moveItemInArray(this.recipe.ingredients, event.previousIndex, event.currentIndex);
    } else {
      console.warn('No active recipe');
    }
  }

  private static newIngredient(): RecipeIngredient {
    return new RecipeIngredient('', 'Description', new RecipeAmount(1, this.TSP_UNIT.id));
  }

  /**
   * Add a new ingredient to the recipe
   * @param idx Where to insert this ingredient in the list
   */
  addIngredient(idx: number) {
    if (this.recipe) {
      this.recipe.ingredients.splice(idx, 0, IngredientsComponent.newIngredient());
    } else {
      console.warn('No active recipe');
    }
  }
}

@Component({
  selector: 'custom-units-dialog',
  templateUrl: 'custom-units-dialog.html',
  standalone: false,
})
export class CustomUnitsDialog {
  @ViewChild('customUnitsName') customUnitsName!: ElementRef<HTMLInputElement>;
  @ViewChild('customUnitsAbbreviation') customUnitsAbbreviation!: ElementRef<HTMLInputElement>;

  constructor(
    public selfRef: MatDialogRef<CustomUnitsDialog>,
    @Inject(MAT_DIALOG_DATA) public data: CustomUnitsContext,
  ) {
    this.selfRef.afterClosed().subscribe((result) => {
      if (result === 'ok') {
        const name = this.customUnitsName.nativeElement.value;
        const abbr = this.customUnitsAbbreviation.nativeElement.value;
        const unitId = this.data.component.saveCustomUnit(name, abbr);
        if (unitId) {
          this.data.component.selectUnits(this.data.ingredientId, unitId);
        } else {
          this.data.component.selectUnits(this.data.ingredientId, this.data.currentUnitId);
        }
      } else {
        this.data.component.selectUnits(this.data.ingredientId, this.data.currentUnitId);
      }
    });
  }
}
