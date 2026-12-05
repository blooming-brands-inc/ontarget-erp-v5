import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { validateSessionForAPI } from "@/lib/validate-session";
import { encrypt } from "@/lib/encryption";
import { maskSecret, isUnchangedSecret } from "@/lib/secret-masking";
import { CompanyLegalEntity, TaxIdType } from "@prisma/client";

// GET - Retrieve tax info for a company. Tax ids come back masked, never decrypted.
export async function GET(request: NextRequest) {
  try {
    const validation = await validateSessionForAPI(request);
    if (!validation.valid) {
      return validation.response;
    }

    const { user } = validation;
    const { searchParams } = new URL(request.url);
    const companyId = searchParams.get("companyId");

    if (!companyId) {
      return NextResponse.json(
        { error: "Company ID is required" },
        { status: 400 }
      );
    }

    // Verify user has ADMIN access to this company (tax info is sensitive PII)
    const company = await db.company.findFirst({
      where: {
        id: companyId,
        OR: [
          { ownerId: user.id },
          {
            members: {
              some: { userId: user.id, role: "ADMIN" },
            },
          },
        ],
      },
    });

    if (!company && user.role !== "SUPER_ADMIN") {
      return NextResponse.json(
        { error: "Admin access required to view tax information" },
        { status: 403 }
      );
    }

    // Get tax info
    const taxInfo = await db.companyTaxInfo.findUnique({
      where: { companyId },
      select: {
        id: true,
        legalEntity: true,
        taxIdType: true,
        taxId: true,
        taxCountry: true,
        vatNumber: true,
        verifiedAt: true,
        verifiedBy: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    if (!taxInfo) {
      return NextResponse.json(
        { error: "Tax information not found" },
        { status: 404 }
      );
    }

    // Tax ids are PII and write-only from the browser's point of view, the same
    // way payment gateway credentials are. Decrypting them into the response put
    // a company's full EIN/VAT number in devtools, the network log and any
    // screenshot of the page; a mask plus a "one is stored" flag is all the
    // settings form needs to render. Nothing about the row is lost: the caller
    // can see that a value exists without being handed it.
    const safeTaxInfo = {
      ...taxInfo,
      taxId: maskSecret(taxInfo.taxId),
      vatNumber: maskSecret(taxInfo.vatNumber),
      hasTaxId: Boolean(taxInfo.taxId),
      hasVatNumber: Boolean(taxInfo.vatNumber),
    };

    return NextResponse.json(
      {
        success: true,
        taxInfo: safeTaxInfo,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Error fetching tax info:", error);
    return NextResponse.json(
      { error: "Failed to fetch tax information" },
      { status: 500 }
    );
  }
}

// PATCH - Update tax info for a company
export async function PATCH(request: NextRequest) {
  try {
    const validation = await validateSessionForAPI(request);
    if (!validation.valid) {
      return validation.response;
    }

    const { user } = validation;
    const body = await request.json();
    const { companyId, legalEntity, taxIdType, taxId, taxCountry, vatNumber } =
      body as {
        companyId: string;
        legalEntity: CompanyLegalEntity;
        taxIdType: TaxIdType;
        taxId: string;
        taxCountry?: string | null;
        vatNumber?: string | null;
      };

    if (!companyId) {
      return NextResponse.json(
        { error: "Company ID is required" },
        { status: 400 }
      );
    }

    // Verify user has ADMIN access to this company
    const company = await db.company.findFirst({
      where: {
        id: companyId,
        OR: [
          { ownerId: user.id },
          {
            members: {
              some: { userId: user.id, role: "ADMIN" },
            },
          },
        ],
      },
    });

    if (!company && user.role !== "SUPER_ADMIN") {
      return NextResponse.json(
        { error: "Admin access required" },
        { status: 403 }
      );
    }

    const existing = await db.companyTaxInfo.findUnique({
      where: { companyId },
      select: { id: true },
    });

    // A create has no stored value to fall back to, so a missing or masked one is
    // a bad request rather than "leave it alone".
    if (!existing) {
      if (!legalEntity || !taxIdType) {
        return NextResponse.json(
          {
            error:
              "Legal entity and tax ID type are required when creating tax information",
          },
          { status: 400 }
        );
      }

      if (isUnchangedSecret(taxId)) {
        return NextResponse.json({ error: "Tax ID is required" }, { status: 400 });
      }
    }

    interface TaxInfoUpdateData {
      legalEntity?: CompanyLegalEntity;
      taxIdType?: TaxIdType;
      taxId?: string;
      taxCountry?: string | null;
      vatNumber?: string | null;
    }

    // The read path returns a mask, so a round-tripped form posts that mask back
    // for every field the user did not touch. Encrypting it would overwrite a
    // working tax id with eight bullets, so a mask means "leave the stored value".
    // The previous version built this object and never filled it in, which made
    // every PATCH an upsert that changed nothing.
    const updateData: TaxInfoUpdateData = {};
    if (legalEntity !== undefined) updateData.legalEntity = legalEntity;
    if (taxIdType !== undefined) updateData.taxIdType = taxIdType;
    if (taxCountry !== undefined) updateData.taxCountry = taxCountry;
    if (typeof taxId === "string" && !isUnchangedSecret(taxId)) {
      updateData.taxId = encrypt(taxId);
    }
    if (typeof vatNumber === "string" && !isUnchangedSecret(vatNumber)) {
      updateData.vatNumber = vatNumber.trim() ? encrypt(vatNumber) : null;
    }

    const taxInfo = await db.companyTaxInfo.upsert({
      where: { companyId },
      create: {
        companyId,
        legalEntity,
        taxIdType,
        taxId: encrypt(taxId),
        taxCountry,
        vatNumber:
          typeof vatNumber === "string" && !isUnchangedSecret(vatNumber)
            ? encrypt(vatNumber)
            : null,
      },
      update: updateData,
    });

    return NextResponse.json(
      {
        success: true,
        message: "Tax information updated successfully",
        taxInfo: {
          id: taxInfo.id,
          legalEntity: taxInfo.legalEntity,
          taxIdType: taxInfo.taxIdType,
          taxCountry: taxInfo.taxCountry,
        },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Error updating tax info:", error);
    return NextResponse.json(
      { error: "Failed to update tax information" },
      { status: 500 }
    );
  }
}
