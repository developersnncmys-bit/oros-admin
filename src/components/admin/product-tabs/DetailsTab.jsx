"use client";

import { useEffect, useState } from "react";

import { getCategories } from "@/api/category.api";
import { getSubCategories } from "@/api/subCategory.api";
import { createProduct, updateProduct } from "@/api/product.api";
import FormField, { inputClass } from "@/components/ui/FormField";
import { extractList } from "@/utils/extractList";
import { slugify } from "@/utils/format";
import { showToast } from "@/store/useToastStore";

const STATUS_OPTIONS = ["DRAFT", "PUBLISHED", "ARCHIVED"];

export default function DetailsTab({ product, onSaved }) {
    const [categories, setCategories] = useState([]);
    const [subCategories, setSubCategories] = useState([]);
    const [isSaving, setIsSaving] = useState(false);
    const [error, setError] = useState("");

    const [form, setForm] = useState({
        name: product?.name || "",
        sku: product?.sku || "",
        slug: product?.slug || "",
        basePrice: product?.basePrice ?? "",
        category:
            typeof product?.category === "object"
                ? product.category?._id
                : product?.category || "",
        subcategory:
            typeof product?.subcategory === "object"
                ? product.subcategory?._id
                : product?.subcategory || "",
        taxRate: product?.taxRate ?? 0,
        // null = "None" (no lead-time badge shown on storefront)
        leadTimeDays:
            product?.leadTimeDays === null
                ? null
                : product?.leadTimeDays ?? 1,
        leadTimeLabel: product?.leadTimeLabel || "",
        minQty: product?.minQty ?? 1,
        status: product?.status || "DRAFT",
        descriptionHeading: product?.descriptionHeading || "",
        descriptionHeadingColor: product?.descriptionHeadingColor || "",
        descriptionPoints:
            Array.isArray(product?.descriptionPoints) && product.descriptionPoints.length
                ? product.descriptionPoints.map((p) => ({
                      text: p?.text || "",
                      color: p?.color || ""
                  }))
                : [{ text: "", color: "" }],
        isCustomisable: product?.isCustomisable || false,
        allowDualColor: product?.allowDualColor || false,
        dualColorSurcharge: product?.dualColorSurcharge ?? 0
    });

    useEffect(() => {
        const load = async () => {
            try {
                const [catRes, subRes] = await Promise.all([
                    // The category API pages by default; the picker needs them all
                    getCategories({ limit: 1000 }),
                    getSubCategories({ limit: 1000 })
                ]);

                setCategories(extractList(catRes?.data, ["categories", "category"]));
                setSubCategories(
                    extractList(subRes?.data, ["subCategories", "subCategory"])
                );
            } catch {
                // dropdowns are non-critical, save still works without them
            }
        };

        load();
    }, []);

    const filteredSubCategories = subCategories.filter((sub) => {
        const catId =
            typeof sub.category === "object" ? sub.category?._id : sub.category;
        return catId === form.category;
    });

    const handleNameChange = (value) => {
        setForm((prev) => ({
            ...prev,
            name: value,
            slug: product ? prev.slug : slugify(value)
        }));
    };

    const handleSubmit = async (event) => {
        event.preventDefault();
        setError("");
        setIsSaving(true);

        const payload = {
            name: form.name,
            sku: form.sku,
            slug: form.slug || slugify(form.name),
            basePrice: Number(form.basePrice) || 0,
            category: form.category,
            subcategory: form.subcategory,
            taxRate: Number(form.taxRate) || 0,
            leadTimeDays:
                form.leadTimeDays === null
                    ? null
                    : Number(form.leadTimeDays) || 0,
            leadTimeLabel: form.leadTimeLabel?.trim() || "",
            minQty: Number(form.minQty) || 1,
            status: form.status,
            descriptionHeading: form.descriptionHeading?.trim() || "",
            descriptionHeadingColor: form.descriptionHeadingColor?.trim() || "",
            descriptionPoints: (form.descriptionPoints || [])
                .map((p) => ({
                    text: (p?.text || "").trim(),
                    color: (p?.color || "").trim()
                }))
                .filter((p) => p.text),
            isCustomisable: form.isCustomisable,
            allowDualColor: form.allowDualColor,
            dualColorSurcharge: Number(form.dualColorSurcharge) || 0
        };

        try {
            const res = product
                ? await updateProduct(product._id, payload)
                : await createProduct(payload);

            showToast(product ? "Product details saved" : "Product created");
            onSaved(res?.data?.product || res?.data);
        } catch (err) {
            setError(err.message || "Failed to save product");
            showToast(err.message || "Failed to save product", {
                tone: "error"
            });
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField label="Name">
                    <input
                        className={inputClass}
                        value={form.name}
                        onChange={(e) => handleNameChange(e.target.value)}
                    />
                </FormField>

                <FormField label="SKU">
                    <input
                        className={inputClass}
                        value={form.sku}
                        onChange={(e) =>
                            setForm((prev) => ({ ...prev, sku: e.target.value }))
                        }
                    />
                </FormField>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField label="Slug (auto)">
                    <input
                        className={inputClass}
                        value={form.slug}
                        onChange={(e) =>
                            setForm((prev) => ({ ...prev, slug: e.target.value }))
                        }
                    />
                </FormField>

                <FormField label="Base price">
                    <input
                        type="number"
                        min="0"
                        className={inputClass}
                        value={form.basePrice}
                        onChange={(e) =>
                            setForm((prev) => ({ ...prev, basePrice: e.target.value }))
                        }
                    />
                </FormField>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField label="Category">
                    <select
                        className={inputClass}
                        value={form.category}
                        onChange={(e) =>
                            setForm((prev) => ({
                                ...prev,
                                category: e.target.value,
                                subcategory: ""
                            }))
                        }
                    >
                        <option value="">Select...</option>
                        {categories.map((category) => (
                            <option key={category._id} value={category._id}>
                                {category.name}
                            </option>
                        ))}
                    </select>
                </FormField>

                <FormField label="Subcategory">
                    <select
                        className={inputClass}
                        value={form.subcategory}
                        onChange={(e) =>
                            setForm((prev) => ({
                                ...prev,
                                subcategory: e.target.value
                            }))
                        }
                    >
                        <option value="">Select...</option>
                        {filteredSubCategories.map((sub) => (
                            <option key={sub._id} value={sub._id}>
                                {sub.name}
                            </option>
                        ))}
                    </select>
                </FormField>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField label="Tax rate %">
                    <input
                        type="number"
                        min="0"
                        className={inputClass}
                        value={form.taxRate}
                        onChange={(e) =>
                            setForm((prev) => ({ ...prev, taxRate: e.target.value }))
                        }
                    />
                </FormField>

                <FormField label="Lead time (days)">
                    <div className="flex gap-2">
                        <select
                            className={inputClass}
                            value={form.leadTimeDays === null ? "none" : "specify"}
                            onChange={(e) =>
                                setForm((prev) => ({
                                    ...prev,
                                    leadTimeDays:
                                        e.target.value === "none" ? null : 1
                                }))
                            }
                        >
                            <option value="specify">Specify days</option>
                            <option value="none">None</option>
                        </select>
                        {form.leadTimeDays !== null && (
                            <input
                                type="number"
                                min="1"
                                className={inputClass}
                                value={form.leadTimeDays}
                                onChange={(e) =>
                                    setForm((prev) => ({
                                        ...prev,
                                        leadTimeDays: e.target.value
                                    }))
                                }
                            />
                        )}
                    </div>
                </FormField>

                {form.leadTimeDays === null && (
                    <FormField label="Lead time label (optional)">
                        <input
                            type="text"
                            maxLength={60}
                            placeholder="e.g. Ready to ship"
                            className={inputClass}
                            value={form.leadTimeLabel}
                            onChange={(e) =>
                                setForm((prev) => ({
                                    ...prev,
                                    leadTimeLabel: e.target.value
                                }))
                            }
                        />
                        <p className="mt-1 text-xs text-text-muted">
                            Shown on the storefront in place of the lead-time badge
                            (e.g. &ldquo;Ready to ship&rdquo;). Leave blank to hide
                            the badge entirely.
                        </p>
                    </FormField>
                )}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField label="Min qty">
                    <input
                        type="number"
                        min="1"
                        className={inputClass}
                        value={form.minQty}
                        onChange={(e) =>
                            setForm((prev) => ({ ...prev, minQty: e.target.value }))
                        }
                    />
                </FormField>

                <FormField label="Status">
                    <select
                        className={inputClass}
                        value={form.status}
                        onChange={(e) =>
                            setForm((prev) => ({ ...prev, status: e.target.value }))
                        }
                    >
                        {STATUS_OPTIONS.map((status) => (
                            <option key={status} value={status}>
                                {status}
                            </option>
                        ))}
                    </select>
                </FormField>
            </div>

            <FormField label="About heading (optional)">
                <div className="flex items-center gap-2">
                    <input
                        type="text"
                        maxLength={80}
                        placeholder='Defaults to "About this object"'
                        className={`${inputClass} flex-1`}
                        value={form.descriptionHeading}
                        onChange={(e) =>
                            setForm((prev) => ({
                                ...prev,
                                descriptionHeading: e.target.value
                            }))
                        }
                    />
                    <input
                        type="color"
                        title="Heading colour (blank = default)"
                        className="h-10 w-12 shrink-0 cursor-pointer rounded-lg border border-border"
                        value={form.descriptionHeadingColor || "#000000"}
                        onChange={(e) =>
                            setForm((prev) => ({
                                ...prev,
                                descriptionHeadingColor: e.target.value
                            }))
                        }
                    />
                    {form.descriptionHeadingColor && (
                        <button
                            type="button"
                            onClick={() =>
                                setForm((prev) => ({
                                    ...prev,
                                    descriptionHeadingColor: ""
                                }))
                            }
                            className="text-xs font-semibold text-text-muted underline hover:text-text"
                        >
                            Clear
                        </button>
                    )}
                </div>
            </FormField>

            <FormField label="Points regarding product">
                <div className="space-y-2">
                    {form.descriptionPoints.map((point, index) => (
                        <div key={index} className="flex items-start gap-2">
                            <span className="pt-2.5 text-xs font-semibold text-text-muted">
                                {index + 1}.
                            </span>
                            <textarea
                                className={`${inputClass} min-h-10 flex-1 resize-y`}
                                placeholder="Point text"
                                value={point.text}
                                onChange={(e) =>
                                    setForm((prev) => ({
                                        ...prev,
                                        descriptionPoints: prev.descriptionPoints.map(
                                            (p, i) =>
                                                i === index
                                                    ? { ...p, text: e.target.value }
                                                    : p
                                        )
                                    }))
                                }
                            />
                            <input
                                type="color"
                                title="Point colour (blank = default)"
                                className="h-10 w-12 shrink-0 cursor-pointer rounded-lg border border-border"
                                value={point.color || "#000000"}
                                onChange={(e) =>
                                    setForm((prev) => ({
                                        ...prev,
                                        descriptionPoints: prev.descriptionPoints.map(
                                            (p, i) =>
                                                i === index
                                                    ? { ...p, color: e.target.value }
                                                    : p
                                        )
                                    }))
                                }
                            />
                            {point.color && (
                                <button
                                    type="button"
                                    onClick={() =>
                                        setForm((prev) => ({
                                            ...prev,
                                            descriptionPoints:
                                                prev.descriptionPoints.map((p, i) =>
                                                    i === index ? { ...p, color: "" } : p
                                                )
                                        }))
                                    }
                                    className="pt-2.5 text-xs font-semibold text-text-muted underline hover:text-text"
                                    title="Clear colour"
                                >
                                    Clear
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={() =>
                                    setForm((prev) => ({
                                        ...prev,
                                        descriptionPoints:
                                            prev.descriptionPoints.length > 1
                                                ? prev.descriptionPoints.filter(
                                                      (_, i) => i !== index
                                                  )
                                                : [{ text: "", color: "" }]
                                    }))
                                }
                                className="rounded-lg border border-border px-2 py-1.5 text-xs text-text-muted hover:text-red-500"
                                title="Remove point"
                            >
                                ×
                            </button>
                        </div>
                    ))}
                    <button
                        type="button"
                        onClick={() =>
                            setForm((prev) => ({
                                ...prev,
                                descriptionPoints: [
                                    ...prev.descriptionPoints,
                                    { text: "", color: "" }
                                ]
                            }))
                        }
                        className="rounded-lg border border-dashed border-border px-3 py-1.5 text-xs font-semibold text-text-muted hover:border-accent hover:text-accent"
                    >
                        + Add point
                    </button>
                </div>
            </FormField>

            <label className="flex items-center gap-2 text-sm font-medium text-text">
                <input
                    type="checkbox"
                    checked={form.isCustomisable}
                    onChange={(e) =>
                        setForm((prev) => ({
                            ...prev,
                            isCustomisable: e.target.checked
                        }))
                    }
                />
                Customisable
            </label>

            <div className="rounded-lg border border-border p-3">
                <label className="flex items-center gap-2 text-sm font-medium text-text">
                    <input
                        type="checkbox"
                        checked={form.allowDualColor}
                        onChange={(e) =>
                            setForm((prev) => ({
                                ...prev,
                                allowDualColor: e.target.checked
                            }))
                        }
                    />
                    Allow dual-colour (customer picks Primary + Secondary)
                </label>
                {form.allowDualColor && (
                    <div className="mt-3">
                        <FormField label="Dual-colour surcharge (₹)">
                            <input
                                type="number"
                                min="0"
                                className={inputClass}
                                value={form.dualColorSurcharge}
                                onChange={(e) =>
                                    setForm((prev) => ({
                                        ...prev,
                                        dualColorSurcharge: e.target.value
                                    }))
                                }
                            />
                        </FormField>
                    </div>
                )}
            </div>

            {error && (
                <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">
                    {error}
                </p>
            )}

            <button
                type="submit"
                disabled={isSaving}
                className="w-full rounded-lg bg-accent px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-accent-dark disabled:opacity-70"
            >
                {isSaving ? "Saving..." : product ? "Save details" : "Create product"}
            </button>
        </form>
    );
}
