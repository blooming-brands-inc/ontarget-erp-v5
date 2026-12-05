import { strToU8, zipSync } from "fflate";

export async function GET() {
  const contentTypes = `<?xml version="1.0" encoding="UTF-8"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
</Types>`;

  const rels = `<?xml version="1.0" encoding="UTF-8"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;

  const workbook = `<?xml version="1.0" encoding="UTF-8"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    <sheet name="Products" sheetId="1" r:id="rId1"/>
  </sheets>
</workbook>`;

  const workbookRels = `<?xml version="1.0" encoding="UTF-8"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
</Relationships>`;

  const sheet = `<?xml version="1.0" encoding="UTF-8"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetData>
    <row r="1">
      <c r="A1" t="inlineStr"><is><t>name*</t></is></c>
      <c r="B1" t="inlineStr"><is><t>price*</t></is></c>
      <c r="C1" t="inlineStr"><is><t>sku</t></is></c>
      <c r="D1" t="inlineStr"><is><t>category</t></is></c>
      <c r="E1" t="inlineStr"><is><t>description</t></is></c>
      <c r="F1" t="inlineStr"><is><t>quantity</t></is></c>
      <c r="G1" t="inlineStr"><is><t>isPublished</t></is></c>
      <c r="H1" t="inlineStr"><is><t>isFeatured</t></is></c>
      <c r="I1" t="inlineStr"><is><t>city</t></is></c>
      <c r="J1" t="inlineStr"><is><t>country</t></is></c>
    </row>
    <row r="2">
      <c r="A2" t="inlineStr"><is><t>Blue T-Shirt</t></is></c>
      <c r="B2" t="inlineStr"><is><t>19.99</t></is></c>
      <c r="C2" t="inlineStr"><is><t>TSHIRT-01</t></is></c>
      <c r="D2" t="inlineStr"><is><t>Apparel</t></is></c>
      <c r="E2" t="inlineStr"><is><t>Comfortable cotton t-shirt</t></is></c>
      <c r="F2" t="inlineStr"><is><t>100</t></is></c>
      <c r="G2" t="inlineStr"><is><t>true</t></is></c>
      <c r="H2" t="inlineStr"><is><t>false</t></is></c>
      <c r="I2" t="inlineStr"><is><t>New York</t></is></c>
      <c r="J2" t="inlineStr"><is><t>United States</t></is></c>
    </row>
  </sheetData>
</worksheet>`;

  const buffer = zipSync(
    {
      "[Content_Types].xml": strToU8(contentTypes),
      "_rels/.rels": strToU8(rels),
      "xl/workbook.xml": strToU8(workbook),
      "xl/_rels/workbook.xml.rels": strToU8(workbookRels),
      "xl/worksheets/sheet1.xml": strToU8(sheet),
    },
    { level: 9 }
  );

  return new Response(buffer, {
    status: 200,
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": "attachment; filename=products-sample.xlsx",
    },
  });
}
