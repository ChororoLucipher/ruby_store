import { useEffect, useId, useRef, useState } from 'react';
import * as productService from '../../services/productService.js';
import {
  buildProductPayload,
  COMMON_UNITS,
  emptyVariantRow,
  toFormState,
} from '../../utils/productForm.js';
import Alert from '../ui/Alert.jsx';
import Button from '../ui/Button.jsx';
import { ArchiveIcon, PlusIcon, RestoreIcon, XIcon } from '../ui/icons.jsx';
import FormField from './FormField.jsx';
import VariantRow from './VariantRow.jsx';

// Side panel (full screen on mobile) to add a product, or edit / archive one.
export default function ProductPanel({ product, categories, onClose, onSaved }) {
  const isEdit = Boolean(product);
  const titleId = useId();
  const categoryListId = useId();
  const unitListId = useId();
  const firstFieldRef = useRef(null);

  const [form, setForm] = useState(() => toFormState(product));
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [busy, setBusy] = useState(null); // 'save' | 'archive' | null

  useEffect(() => {
    firstFieldRef.current?.focus();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === 'Escape' && !busy) onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [busy, onClose]);

  const setField = (field) => (event) =>
    setForm((current) => ({ ...current, [field]: event.target.value }));

  function changeVariant(key, field, value) {
    setForm((current) => ({
      ...current,
      variants: current.variants.map((row) => (row.key === key ? { ...row, [field]: value } : row)),
    }));
  }

  function addVariant() {
    setForm((current) => ({ ...current, variants: [...current.variants, emptyVariantRow()] }));
  }

  function removeVariant(key) {
    setForm((current) => ({
      ...current,
      variants: current.variants.filter((row) => row.key !== key),
    }));
  }

  function toggleVariants(event) {
    const hasVariants = event.target.checked;
    if (!hasVariants && form.variants.length > 1) {
      setErrors((current) => ({
        ...current,
        variants: 'Remove the extra sizes first, then turn sizes off.',
      }));
      return;
    }
    setErrors(({ variants: _removed, ...rest }) => rest);
    setForm((current) => ({ ...current, hasVariants }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const { errors: found, payload } = buildProductPayload(form, categories);
    setErrors(found);
    setFormError(null);
    if (Object.keys(found).length > 0) {
      setFormError('Check the highlighted fields.');
      return;
    }

    setBusy('save');
    try {
      const saved = isEdit
        ? await productService.updateProduct(product.id, payload)
        : await productService.createProduct(payload);
      onSaved(saved, isEdit ? 'Changes saved.' : 'Product added.');
    } catch (error) {
      setFormError(error.message);
      setBusy(null);
    }
  }

  async function toggleArchived() {
    setBusy('archive');
    setFormError(null);
    try {
      const saved = product.archived
        ? await productService.restoreProduct(product.id)
        : await productService.archiveProduct(product.id);
      onSaved(saved, product.archived ? 'Product restored.' : 'Product archived.');
    } catch (error) {
      setFormError(error.message);
      setBusy(null);
    }
  }

  return (
    <div className="fixed inset-0 z-40 flex justify-end">
      <button
        type="button"
        tabIndex={-1}
        aria-hidden="true"
        onClick={() => !busy && onClose()}
        className="absolute inset-0 hidden cursor-default bg-gray-900/40 md:block"
      />
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative flex h-full w-full flex-col bg-white shadow-2xl md:max-w-xl md:border-l-4 md:border-ruby-700"
      >
        <header className="flex items-center justify-between border-b border-sand bg-ruby-700 px-5 py-4 text-white md:bg-white md:text-ruby-800">
          <h2 id={titleId} className="font-display text-xl">
            {isEdit ? 'Edit product' : 'Add product'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={Boolean(busy)}
            aria-label="Close"
            className="rounded-lg p-2 hover:bg-ruby-800 md:hover:bg-ruby-50"
          >
            <XIcon className="size-6" />
          </button>
        </header>

        <form onSubmit={handleSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
          <div className="flex-1 space-y-4 overflow-y-auto px-5 py-5">
            {formError && <Alert>{formError}</Alert>}
            {product?.archived && (
              <Alert type="success">This product is archived. Restore it to sell it again.</Alert>
            )}

            <FormField
              ref={firstFieldRef}
              label="Name"
              placeholder="Lucky Me Pancit Canton"
              value={form.name}
              onChange={setField('name')}
              error={errors.name}
              autoComplete="off"
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                label="Category"
                placeholder="Snacks"
                list={categoryListId}
                value={form.categoryInput}
                onChange={setField('categoryInput')}
                error={errors.category}
                hint="Pick one, or type a new name to create it"
                autoComplete="off"
              />
              <datalist id={categoryListId}>
                {categories.map((category) => (
                  <option key={category.id} value={category.name} />
                ))}
              </datalist>

              <FormField
                label="Unit"
                placeholder="pack"
                list={unitListId}
                value={form.unit}
                onChange={setField('unit')}
                error={errors.unit}
                autoComplete="off"
              />
              <datalist id={unitListId}>
                {COMMON_UNITS.map((unit) => (
                  <option key={unit} value={unit} />
                ))}
              </datalist>
            </div>

            <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-sand px-3 py-3 select-none">
              <input
                type="checkbox"
                role="switch"
                checked={form.hasVariants}
                onChange={toggleVariants}
                className="peer sr-only"
              />
              <span
                aria-hidden="true"
                className="relative h-6 w-11 shrink-0 rounded-full bg-gray-300 transition peer-checked:bg-ruby-700 peer-focus-visible:ring-4 peer-focus-visible:ring-ruby-600/25 after:absolute after:top-0.5 after:left-0.5 after:size-5 after:rounded-full after:bg-white after:shadow after:transition peer-checked:after:translate-x-5"
              />
              <span>
                <span className="block text-sm font-medium text-gray-900">
                  Has sizes / variants
                </span>
                <span className="block text-xs text-gray-500">
                  For example 250ml, 1L — each with its own price and stock
                </span>
              </span>
            </label>
            {errors.variants && <p className="text-sm text-red-700">{errors.variants}</p>}

            <div className="space-y-3">
              {form.variants.map((row, index) => (
                <VariantRow
                  key={row.key}
                  row={row}
                  index={index}
                  hasVariants={form.hasVariants}
                  unit={form.unit}
                  errors={errors}
                  onChange={changeVariant}
                  onRemove={form.variants.length > 1 ? removeVariant : null}
                />
              ))}
            </div>

            {form.hasVariants && (
              <button
                type="button"
                onClick={addVariant}
                className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm font-semibold text-ruby-700 hover:bg-ruby-50"
              >
                <PlusIcon className="size-4" />
                Add size
              </button>
            )}

            <p className="text-xs text-gray-500">
              {isEdit
                ? 'Stock changes only through Stock-in and sales. New sizes can have opening stock.'
                : 'Stock and cost here are the opening stock. Later deliveries go through Stock-in.'}
            </p>
          </div>

          <footer className="flex gap-3 border-t border-sand bg-white px-5 py-4">
            {isEdit && (
              <Button
                type="button"
                variant="outline"
                onClick={toggleArchived}
                loading={busy === 'archive'}
                disabled={busy === 'save'}
                fullWidth={false}
                className="shrink-0"
              >
                {busy !== 'archive' &&
                  (product.archived ? (
                    <RestoreIcon className="size-4" />
                  ) : (
                    <ArchiveIcon className="size-4" />
                  ))}
                {product.archived ? 'Restore' : 'Archive'}
              </Button>
            )}
            <Button type="submit" loading={busy === 'save'} disabled={busy === 'archive'}>
              {busy === 'save' ? 'Saving…' : isEdit ? 'Save changes' : 'Save product'}
            </Button>
          </footer>
        </form>
      </section>
    </div>
  );
}
