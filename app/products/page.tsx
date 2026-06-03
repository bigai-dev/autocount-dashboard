import autocount, { friendly } from "@/lib/autocount";
import { fetchAllPages } from "@/lib/helpers";
import { ProductForm } from "@/components/ProductForm";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Table, TableHead, TableHeader, TableRow, TableCell, TableBody } from "@/components/ui/table";
import { ConfirmForm } from "@/components/ConfirmForm";
import { deleteProduct } from "@/actions/products";
import { ListSearch } from "@/components/ListSearch";
import { fmtMYR } from "@/lib/format";

interface ProductRow {
  product?: {
    productCode?: string;
    productName?: string;
    productType?: string;
    unit?: string;
    price?: number;
    status?: string;
  };
}

const TYPE_LABEL: Record<string, string> = { I: "Item", S: "Service" };
const STATUS_LABEL: Record<string, string> = { A: "Active", I: "Inactive" };

export default async function ProductsPage() {
  let products: ProductRow[] = [];
  let apiError: string | null = null;
  try {
    products = await fetchAllPages<ProductRow>(autocount, "/product/listing", {}, "POST");
  } catch (e) {
    apiError = friendly(e);
  }

  return (
    <>
      <div className="flex items-center justify-between mb-5">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            Products <span className="text-slate-400 text-sm font-normal">· Items & Services</span>
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {products.length} record{products.length === 1 ? "" : "s"} · API: <code className="text-xs bg-slate-100 px-1.5 py-0.5 rounded">/product</code>
          </p>
        </div>
        <ProductForm mode="create" trigger={<Button size="sm">+ New Product</Button>} />
      </div>

      {apiError && (
        <div className="p-4 rounded-md bg-red-50 border border-red-200 text-red-800 text-sm mb-4">
          API error: {apiError}
        </div>
      )}

      <Card className="overflow-hidden">
        <ListSearch rowClass="product-row" placeholder="Search by code or name…" />
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Code</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>UOM</TableHead>
                <TableHead className="text-right">Price</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {products.length === 0 && (
                <TableRow>
                  <TableCell colSpan={7} className="text-center text-slate-500 text-sm py-12">
                    No products yet.
                  </TableCell>
                </TableRow>
              )}
              {products.map((row) => {
                const p = row.product || {};
                const code = p.productCode || "";
                const name = p.productName || "";
                return (
                  <TableRow key={code} className="product-row" data-search={`${code} ${name}`.toLowerCase()}>
                    <TableCell className="font-mono text-xs text-slate-700">{code}</TableCell>
                    <TableCell className="text-slate-900 font-medium">{name}</TableCell>
                    <TableCell className="text-slate-600">{TYPE_LABEL[p.productType || ""] || p.productType || ""}</TableCell>
                    <TableCell className="text-slate-600">{p.unit || ""}</TableCell>
                    <TableCell className="text-right num text-slate-700">{p.price != null ? fmtMYR(p.price) : ""}</TableCell>
                    <TableCell className="text-slate-600">{STATUS_LABEL[p.status || ""] || p.status || ""}</TableCell>
                    <TableCell className="text-right whitespace-nowrap space-x-1">
                      <ProductForm
                        mode="edit"
                        initialCode={code}
                        trigger={
                          <Button variant="ghost" size="sm" className="text-xs h-auto px-2 py-1 text-brand-600 hover:underline">
                            Edit
                          </Button>
                        }
                      />
                      <ConfirmForm
                        action={deleteProduct.bind(null, code)}
                        message={`Delete product ${code}?`}
                        label="Delete"
                      />
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </Card>
    </>
  );
}
