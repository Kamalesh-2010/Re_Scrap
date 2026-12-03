import fs from "fs";
import path from "path";

const FILE_ALIGNMENT = 0x200;
const SECTION_ALIGNMENT = 0x1000;
const IMAGE_BASE = 0x140000000n;

function alignUp(value: number, alignment: number): number {
  return Math.ceil(value / alignment) * alignment;
}

function toUtf16LeZ(str: string): Buffer {
  return Buffer.from(`${str}\0`, "utf16le");
}

function toAsciiZ(str: string): Buffer {
  return Buffer.from(`${str}\0`, "ascii");
}

function buildResourceSection(rsrcRva: number, pngBytes: Buffer): Buffer {
  // Layout inside .rsrc:
  // 0x00: Root Dir (16 + 2*8 = 32 bytes)
  // 0x20: RT_ICON Name Dir (16 + 8 = 24 bytes)
  // 0x38: RT_ICON Lang Dir (16 + 8 = 24 bytes)
  // 0x50: RT_GROUP_ICON Name Dir (16 + 8 = 24 bytes)
  // 0x68: RT_GROUP_ICON Lang Dir (16 + 8 = 24 bytes)
  // 0x80: DataEntry for RT_ICON (16 bytes)
  // 0x90: DataEntry for RT_GROUP_ICON (16 bytes)
  // 0xA0: GRPICONDIR + GRPICONDIRENTRY (20 bytes)
  // 0xB8: Raw PNG icon data (aligned to 8 bytes)
  const dirRootOff = 0x00;
  const dirIconNameOff = 0x20;
  const dirIconLangOff = 0x38;
  const dirGroupNameOff = 0x50;
  const dirGroupLangOff = 0x68;
  const dataEntryIconOff = 0x80;
  const dataEntryGroupOff = 0x90;
  const groupDataOff = 0xa0;
  const iconDataOff = 0xb8;

  const totalSize = iconDataOff + pngBytes.length;
  const buf = Buffer.alloc(totalSize);

  // Root Directory (2 ID entries: 3 = RT_ICON, 14 = RT_GROUP_ICON)
  buf.writeUInt16LE(2, dirRootOff + 14);
  buf.writeUInt32LE(3, dirRootOff + 16);
  buf.writeUInt32LE((0x80000000 | dirIconNameOff) >>> 0, dirRootOff + 20);
  buf.writeUInt32LE(14, dirRootOff + 24);
  buf.writeUInt32LE((0x80000000 | dirGroupNameOff) >>> 0, dirRootOff + 28);

  // RT_ICON Name Dir (ID 1)
  buf.writeUInt16LE(1, dirIconNameOff + 14);
  buf.writeUInt32LE(1, dirIconNameOff + 16);
  buf.writeUInt32LE((0x80000000 | dirIconLangOff) >>> 0, dirIconNameOff + 20);

  // RT_ICON Lang Dir (0x0409 EN-US)
  buf.writeUInt16LE(1, dirIconLangOff + 14);
  buf.writeUInt32LE(0x0409, dirIconLangOff + 16);
  buf.writeUInt32LE(dataEntryIconOff, dirIconLangOff + 20);

  // RT_GROUP_ICON Name Dir (ID 1)
  buf.writeUInt16LE(1, dirGroupNameOff + 14);
  buf.writeUInt32LE(1, dirGroupNameOff + 16);
  buf.writeUInt32LE((0x80000000 | dirGroupLangOff) >>> 0, dirGroupNameOff + 20);

  // RT_GROUP_ICON Lang Dir (0x0409 EN-US)
  buf.writeUInt16LE(1, dirGroupLangOff + 14);
  buf.writeUInt32LE(0x0409, dirGroupLangOff + 16);
  buf.writeUInt32LE(dataEntryGroupOff, dirGroupLangOff + 20);

  // IMAGE_RESOURCE_DATA_ENTRY for RT_ICON
  buf.writeUInt32LE(rsrcRva + iconDataOff, dataEntryIconOff + 0);
  buf.writeUInt32LE(pngBytes.length, dataEntryIconOff + 4);

  // IMAGE_RESOURCE_DATA_ENTRY for RT_GROUP_ICON
  buf.writeUInt32LE(rsrcRva + groupDataOff, dataEntryGroupOff + 0);
  buf.writeUInt32LE(20, dataEntryGroupOff + 4);

  // GRPICONDIR (6 bytes) + GRPICONDIRENTRY (14 bytes)
  buf.writeUInt16LE(0, groupDataOff + 0); // idReserved
  buf.writeUInt16LE(1, groupDataOff + 2); // idType (1 = icon)
  buf.writeUInt16LE(1, groupDataOff + 4); // idCount
  buf.writeUInt8(192, groupDataOff + 6); // bWidth (192px)
  buf.writeUInt8(192, groupDataOff + 7); // bHeight (192px)
  buf.writeUInt8(0, groupDataOff + 8); // bColorCount
  buf.writeUInt8(0, groupDataOff + 9); // bReserved
  buf.writeUInt16LE(1, groupDataOff + 10); // wPlanes
  buf.writeUInt16LE(32, groupDataOff + 12); // wBitCount
  buf.writeUInt32LE(pngBytes.length, groupDataOff + 14); // dwBytesInRes
  buf.writeUInt16LE(1, groupDataOff + 18); // nID

  pngBytes.copy(buf, iconDataOff);
  return buf;
}

function buildMinimalRelocSection(): Buffer {
  // Single valid IMAGE_BASE_RELOCATION block with one IMAGE_REL_BASED_ABSOLUTE (no-op) entry
  const buf = Buffer.alloc(12);
  buf.writeUInt32LE(0x1000, 0); // VirtualAddress (.text page)
  buf.writeUInt32LE(12, 4); // SizeOfBlock (8-byte header + 2*2-byte entries, 4-byte aligned)
  buf.writeUInt16LE(0, 8); // IMAGE_REL_BASED_ABSOLUTE (no-op)
  buf.writeUInt16LE(0, 10); // IMAGE_REL_BASED_ABSOLUTE (no-op)
  return buf;
}

interface X64Patch {
  patchOffset: number;
  nextRipOffset: number;
  targetRva: number;
}

/**
 * Generates a genuine, standards-compliant native 64-bit Windows GUI executable (PE32+).
 *
 * When double-clicked on Windows 10/11:
 *  1. Resolves its own full path via GetModuleFileNameW
 *  2. Publishes RESCRAP_EXE_PATH in the child process environment via SetEnvironmentVariableW
 *  3. Launches Windows PowerShell invisibly (CREATE_NO_WINDOW) with a UTF-16LE -EncodedCommand
 *     bootstrap that extracts any appended self-extracting ZIP payload and starts ReScrap
 *  4. Shows a native Windows error MessageBoxW if CreateProcessW fails
 */
export function buildWindowsLauncherPeHeader(powershellBootstrapScript: string): Buffer {
  const encodedBootstrap = Buffer.from(powershellBootstrapScript, "utf16le").toString("base64");
  const fullCommandLine = `powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -EncodedCommand ${encodedBootstrap}`;

  // ---------------------------------------------------------------------------
  // 1. Build .rdata (IAT + Import Directory + Hint/Name table + read-only strings)
  // ---------------------------------------------------------------------------
  const rdataRva = 0x2000;
  const kernel32Funcs = [
    "GetModuleFileNameW",
    "SetEnvironmentVariableW",
    "CreateProcessW",
    "CloseHandle",
    "ExitProcess",
  ];
  const user32Funcs = ["MessageBoxW"];

  // Offsets inside .rdata
  const iatKernel32Off = 0x00; // 6 * 8 = 48 bytes (5 entries + null)
  const iatUser32Off = iatKernel32Off + (kernel32Funcs.length + 1) * 8; // 2 * 8 = 16 bytes
  const iatTotalSize = iatUser32Off + (user32Funcs.length + 1) * 8; // 64 bytes

  const importDirOff = alignUp(iatTotalSize, 16); // 3 descriptors * 20 = 60 bytes
  const iltKernel32Off = alignUp(importDirOff + 3 * 20, 8);
  const iltUser32Off = iltKernel32Off + (kernel32Funcs.length + 1) * 8;
  let cursor = alignUp(iltUser32Off + (user32Funcs.length + 1) * 8, 8);

  const kernel32DllNameOff = cursor;
  const kernel32DllNameBuf = toAsciiZ("KERNEL32.dll");
  cursor = alignUp(cursor + kernel32DllNameBuf.length, 2);

  const user32DllNameOff = cursor;
  const user32DllNameBuf = toAsciiZ("USER32.dll");
  cursor = alignUp(cursor + user32DllNameBuf.length, 2);

  const hintNameOffsets: Record<string, number> = {};
  const hintNameBufs: Array<{ off: number; buf: Buffer }> = [];
  for (const fn of [...kernel32Funcs, ...user32Funcs]) {
    cursor = alignUp(cursor, 2);
    const fnBuf = toAsciiZ(fn);
    const entryBuf = Buffer.alloc(2 + fnBuf.length);
    entryBuf.writeUInt16LE(0, 0); // Hint
    fnBuf.copy(entryBuf, 2);
    hintNameOffsets[fn] = cursor;
    hintNameBufs.push({ off: cursor, buf: entryBuf });
    cursor += entryBuf.length;
  }

  cursor = alignUp(cursor, 4);
  const strEnvNameOff = cursor;
  const strEnvNameBuf = toUtf16LeZ("RESCRAP_EXE_PATH");
  cursor = alignUp(cursor + strEnvNameBuf.length, 4);

  const strErrTitleOff = cursor;
  const strErrTitleBuf = toUtf16LeZ("ReScrap");
  cursor = alignUp(cursor + strErrTitleBuf.length, 4);

  const strErrMsgOff = cursor;
  const strErrMsgBuf = toUtf16LeZ(
    "Could not start ReScrap. Please make sure Windows PowerShell is enabled and try again."
  );
  cursor += strErrMsgBuf.length;

  const rdataBuf = Buffer.alloc(cursor);

  // Fill ILT & IAT with RVAs to Hint/Name entries
  kernel32Funcs.forEach((fn, idx) => {
    const rva = BigInt(rdataRva + hintNameOffsets[fn]);
    rdataBuf.writeBigUInt64LE(rva, iltKernel32Off + idx * 8);
    rdataBuf.writeBigUInt64LE(rva, iatKernel32Off + idx * 8);
  });
  user32Funcs.forEach((fn, idx) => {
    const rva = BigInt(rdataRva + hintNameOffsets[fn]);
    rdataBuf.writeBigUInt64LE(rva, iltUser32Off + idx * 8);
    rdataBuf.writeBigUInt64LE(rva, iatUser32Off + idx * 8);
  });

  // Import Descriptor 0: KERNEL32.dll
  rdataBuf.writeUInt32LE(rdataRva + iltKernel32Off, importDirOff + 0); // OriginalFirstThunk
  rdataBuf.writeUInt32LE(0, importDirOff + 4); // TimeDateStamp
  rdataBuf.writeUInt32LE(0, importDirOff + 8); // ForwarderChain
  rdataBuf.writeUInt32LE(rdataRva + kernel32DllNameOff, importDirOff + 12); // Name
  rdataBuf.writeUInt32LE(rdataRva + iatKernel32Off, importDirOff + 16); // FirstThunk

  // Import Descriptor 1: USER32.dll
  rdataBuf.writeUInt32LE(rdataRva + iltUser32Off, importDirOff + 20);
  rdataBuf.writeUInt32LE(0, importDirOff + 24);
  rdataBuf.writeUInt32LE(0, importDirOff + 28);
  rdataBuf.writeUInt32LE(rdataRva + user32DllNameOff, importDirOff + 32);
  rdataBuf.writeUInt32LE(rdataRva + iatUser32Off, importDirOff + 36);
  // Import Descriptor 2: 20 zero bytes (null terminator)

  kernel32DllNameBuf.copy(rdataBuf, kernel32DllNameOff);
  user32DllNameBuf.copy(rdataBuf, user32DllNameOff);
  for (const item of hintNameBufs) {
    item.buf.copy(rdataBuf, item.off);
  }
  strEnvNameBuf.copy(rdataBuf, strEnvNameOff);
  strErrTitleBuf.copy(rdataBuf, strErrTitleOff);
  strErrMsgBuf.copy(rdataBuf, strErrMsgOff);

  const iatRva = {
    GetModuleFileNameW: rdataRva + iatKernel32Off + 0 * 8,
    SetEnvironmentVariableW: rdataRva + iatKernel32Off + 1 * 8,
    CreateProcessW: rdataRva + iatKernel32Off + 2 * 8,
    CloseHandle: rdataRva + iatKernel32Off + 3 * 8,
    ExitProcess: rdataRva + iatKernel32Off + 4 * 8,
    MessageBoxW: rdataRva + iatUser32Off + 0 * 8,
  };

  // ---------------------------------------------------------------------------
  // 2. Build .data (writable buffers for exePath, STARTUPINFOW, PROCESS_INFO, cmdLine)
  // ---------------------------------------------------------------------------
  const dataRva = rdataRva + alignUp(rdataBuf.length, SECTION_ALIGNMENT);
  const exePathOff = 0x0000; // 2048 bytes (1024 WCHARs)
  const siOff = 0x0800; // 104 bytes (STARTUPINFOW)
  const piOff = 0x0880; // 24 bytes (PROCESS_INFORMATION)
  const cmdLineOff = 0x08a0; // Writable UTF-16LE command line
  const cmdLineBuf = toUtf16LeZ(fullCommandLine);
  const dataBuf = Buffer.alloc(cmdLineOff + cmdLineBuf.length + 16);

  // Pre-initialize STARTUPINFOW: cb = 104, dwFlags = STARTF_USESHOWWINDOW (1), wShowWindow = SW_HIDE (0)
  dataBuf.writeUInt32LE(104, siOff + 0);
  dataBuf.writeUInt32LE(1, siOff + 60);
  dataBuf.writeUInt16LE(0, siOff + 64);
  cmdLineBuf.copy(dataBuf, cmdLineOff);

  // ---------------------------------------------------------------------------
  // 3. Build .text (100% RIP-relative x64 Windows GUI entry point)
  // ---------------------------------------------------------------------------
  const textRva = 0x1000;
  const code: number[] = [];
  const patches: X64Patch[] = [];

  const emit = (...bytes: number[]) => {
    for (const b of bytes) code.push(b & 0xff);
  };
  const emitRipDisp = (targetRva: number) => {
    const patchOffset = code.length;
    emit(0, 0, 0, 0);
    patches.push({ patchOffset, nextRipOffset: code.length, targetRva });
  };
  const emitLeaRcx = (rva: number) => {
    emit(0x48, 0x8d, 0x0d);
    emitRipDisp(rva);
  };
  const emitLeaRdx = (rva: number) => {
    emit(0x48, 0x8d, 0x15);
    emitRipDisp(rva);
  };
  const emitLeaR8 = (rva: number) => {
    emit(0x4c, 0x8d, 0x05);
    emitRipDisp(rva);
  };
  const emitLeaRax = (rva: number) => {
    emit(0x48, 0x8d, 0x05);
    emitRipDisp(rva);
  };
  const emitMovRcxMem = (rva: number) => {
    emit(0x48, 0x8b, 0x0d);
    emitRipDisp(rva);
  };
  const emitCallIat = (rva: number) => {
    emit(0xff, 0x15);
    emitRipDisp(rva);
  };

  // Entry point: RSP is 8 mod 16 -> sub rsp, 0x88 aligns RSP to 0 mod 16 (with 32B shadow + 6 stack args)
  emit(0x48, 0x81, 0xec, 0x88, 0x00, 0x00, 0x00); // sub rsp, 0x88

  // GetModuleFileNameW(NULL, &exePath, 1024)
  emit(0x31, 0xc9); // xor ecx, ecx
  emitLeaRdx(dataRva + exePathOff);
  emit(0x41, 0xb8, 0x00, 0x04, 0x00, 0x00); // mov r8d, 1024
  emitCallIat(iatRva.GetModuleFileNameW);

  // SetEnvironmentVariableW(L"RESCRAP_EXE_PATH", &exePath)
  emitLeaRcx(rdataRva + strEnvNameOff);
  emitLeaRdx(dataRva + exePathOff);
  emitCallIat(iatRva.SetEnvironmentVariableW);

  // CreateProcessW(NULL, &cmdLine, NULL, NULL, FALSE, CREATE_NO_WINDOW, NULL, NULL, &si, &pi)
  emit(0x31, 0xc9); // xor ecx, ecx (lpApplicationName = NULL)
  emitLeaRdx(dataRva + cmdLineOff); // lpCommandLine (writable in .data)
  emit(0x45, 0x31, 0xc0); // xor r8d, r8d (lpProcessAttributes = NULL)
  emit(0x45, 0x31, 0xc9); // xor r9d, r9d (lpThreadAttributes = NULL)
  emit(0x48, 0xc7, 0x44, 0x24, 0x20, 0x00, 0x00, 0x00, 0x00); // [rsp+0x20] = 0 (bInheritHandles)
  emit(0x48, 0xc7, 0x44, 0x24, 0x28, 0x00, 0x00, 0x00, 0x08); // [rsp+0x28] = 0x08000000 (CREATE_NO_WINDOW)
  emit(0x48, 0xc7, 0x44, 0x24, 0x30, 0x00, 0x00, 0x00, 0x00); // [rsp+0x30] = 0 (lpEnvironment)
  emit(0x48, 0xc7, 0x44, 0x24, 0x38, 0x00, 0x00, 0x00, 0x00); // [rsp+0x38] = 0 (lpCurrentDirectory)
  emitLeaRax(dataRva + siOff);
  emit(0x48, 0x89, 0x44, 0x24, 0x40); // [rsp+0x40] = &si
  emitLeaRax(dataRva + piOff);
  emit(0x48, 0x89, 0x44, 0x24, 0x48); // [rsp+0x48] = &pi
  emitCallIat(iatRva.CreateProcessW);

  // if (eax == 0) goto fail
  emit(0x85, 0xc0); // test eax, eax
  emit(0x74); // jz rel8
  const jzPatchOffset = code.length;
  emit(0x00);
  const jzNextOffset = code.length;

  // Success: CloseHandle(pi.hProcess); CloseHandle(pi.hThread); ExitProcess(0)
  emitMovRcxMem(dataRva + piOff);
  emitCallIat(iatRva.CloseHandle);
  emitMovRcxMem(dataRva + piOff + 8);
  emitCallIat(iatRva.CloseHandle);
  emit(0x31, 0xc9); // xor ecx, ecx
  emitCallIat(iatRva.ExitProcess);

  // fail: MessageBoxW(NULL, strErrMsg, strErrTitle, MB_OK | MB_ICONERROR); ExitProcess(1)
  const failOffset = code.length;
  const rel8 = failOffset - jzNextOffset;
  if (rel8 < 0 || rel8 > 127) {
    throw new Error(`Unexpected jz offset: ${rel8}`);
  }
  code[jzPatchOffset] = rel8;

  emit(0x31, 0xc9); // xor ecx, ecx
  emitLeaRdx(rdataRva + strErrMsgOff);
  emitLeaR8(rdataRva + strErrTitleOff);
  emit(0x41, 0xb9, 0x10, 0x00, 0x00, 0x00); // mov r9d, 0x10 (MB_ICONERROR)
  emitCallIat(iatRva.MessageBoxW);
  emit(0xb9, 0x01, 0x00, 0x00, 0x00); // mov ecx, 1
  emitCallIat(iatRva.ExitProcess);

  const textBuf = Buffer.from(code);
  for (const p of patches) {
    const disp = p.targetRva - (textRva + p.nextRipOffset);
    textBuf.writeInt32LE(disp, p.patchOffset);
  }

  // ---------------------------------------------------------------------------
  // 4. Optional .rsrc (ReScrap green app icon from public/pwa-192x192.png)
  // ---------------------------------------------------------------------------
  const iconCandidates = [
    path.join(process.cwd(), "public", "pwa-192x192.png"),
    path.join(process.cwd(), "dist", "pwa-192x192.png"),
  ];
  let iconPng: Buffer | null = null;
  for (const candidate of iconCandidates) {
    if (fs.existsSync(candidate)) {
      iconPng = fs.readFileSync(candidate);
      break;
    }
  }

  interface SectionSpec {
    name: string;
    rva: number;
    data: Buffer;
    characteristics: number;
  }

  const sections: SectionSpec[] = [
    { name: ".text", rva: textRva, data: textBuf, characteristics: 0x60000020 },
    { name: ".rdata", rva: rdataRva, data: rdataBuf, characteristics: 0x40000040 },
    { name: ".data", rva: dataRva, data: dataBuf, characteristics: 0xc0000040 },
  ];

  let nextRva = dataRva + alignUp(dataBuf.length, SECTION_ALIGNMENT);
  let rsrcRva = 0;
  let rsrcSize = 0;
  if (iconPng && iconPng.length > 0) {
    const rsrcBuf = buildResourceSection(nextRva, iconPng);
    rsrcRva = nextRva;
    rsrcSize = rsrcBuf.length;
    sections.push({
      name: ".rsrc",
      rva: rsrcRva,
      data: rsrcBuf,
      characteristics: 0x40000040,
    });
    nextRva += alignUp(rsrcBuf.length, SECTION_ALIGNMENT);
  }

  const relocBuf = buildMinimalRelocSection();
  const relocRva = nextRva;
  sections.push({
    name: ".reloc",
    rva: relocRva,
    data: relocBuf,
    characteristics: 0x42000040, // CNT_INITIALIZED_DATA | MEM_DISCARDABLE | MEM_READ
  });
  nextRva += alignUp(relocBuf.length, SECTION_ALIGNMENT);

  // ---------------------------------------------------------------------------
  // 5. Assemble DOS Header + PE32+ Headers + Section Table + Aligned Sections
  // ---------------------------------------------------------------------------
  const sizeOfHeaders = 0x400; // Fits DOS(0x80) + PE(4) + COFF(20) + Opt(240) + 5*40(200) = 0x250 <= 0x400
  const headersBuf = Buffer.alloc(sizeOfHeaders);

  // DOS Header ("MZ")
  headersBuf.write("MZ", 0, "ascii");
  headersBuf.writeUInt16LE(0x0090, 2);
  headersBuf.writeUInt16LE(0x0003, 4);
  headersBuf.writeUInt16LE(0x0004, 8);
  headersBuf.writeUInt16LE(0xffff, 12);
  headersBuf.writeUInt16LE(0x00b8, 16);
  headersBuf.writeUInt16LE(0x0040, 24);
  headersBuf.writeUInt32LE(0x80, 0x3c); // e_lfanew = 0x80

  // Standard minimal DOS stub ("This program cannot be run in DOS mode.")
  const dosStub = Buffer.from(
    "0e1fba0e00b409cd21b8014ccd21546869732070726f6772616d2063616e6e6f742062652072756e20696e20444f53206d6f64652e0d0d0a2400000000000000",
    "hex"
  );
  dosStub.copy(headersBuf, 0x40);

  // PE Signature
  const peOff = 0x80;
  headersBuf.write("PE\0\0", peOff, "ascii");

  // COFF File Header (20 bytes at 0x84)
  const coffOff = peOff + 4;
  headersBuf.writeUInt16LE(0x8664, coffOff + 0); // Machine: AMD64
  headersBuf.writeUInt16LE(sections.length, coffOff + 2); // NumberOfSections
  headersBuf.writeUInt32LE(Math.floor(Date.now() / 1000) >>> 0, coffOff + 4); // TimeDateStamp
  headersBuf.writeUInt32LE(0, coffOff + 8); // PointerToSymbolTable
  headersBuf.writeUInt32LE(0, coffOff + 12); // NumberOfSymbols
  headersBuf.writeUInt16LE(0xf0, coffOff + 16); // SizeOfOptionalHeader (240)
  headersBuf.writeUInt16LE(0x0022, coffOff + 18); // EXECUTABLE_IMAGE | LARGE_ADDRESS_AWARE

  // Optional Header PE32+ (240 bytes at 0x98)
  const optOff = coffOff + 20;
  const rawTextSize = alignUp(textBuf.length, FILE_ALIGNMENT);
  const rawInitDataSize = sections
    .slice(1)
    .reduce((sum, s) => sum + alignUp(s.data.length, FILE_ALIGNMENT), 0);

  headersBuf.writeUInt16LE(0x020b, optOff + 0); // Magic: PE32+
  headersBuf.writeUInt8(14, optOff + 2); // MajorLinkerVersion
  headersBuf.writeUInt8(0, optOff + 3); // MinorLinkerVersion
  headersBuf.writeUInt32LE(rawTextSize, optOff + 4); // SizeOfCode
  headersBuf.writeUInt32LE(rawInitDataSize, optOff + 8); // SizeOfInitializedData
  headersBuf.writeUInt32LE(0, optOff + 12); // SizeOfUninitializedData
  headersBuf.writeUInt32LE(textRva, optOff + 16); // AddressOfEntryPoint
  headersBuf.writeUInt32LE(textRva, optOff + 20); // BaseOfCode
  headersBuf.writeBigUInt64LE(IMAGE_BASE, optOff + 24); // ImageBase
  headersBuf.writeUInt32LE(SECTION_ALIGNMENT, optOff + 32); // SectionAlignment
  headersBuf.writeUInt32LE(FILE_ALIGNMENT, optOff + 36); // FileAlignment
  headersBuf.writeUInt16LE(6, optOff + 40); // MajorOperatingSystemVersion
  headersBuf.writeUInt16LE(0, optOff + 42); // MinorOperatingSystemVersion
  headersBuf.writeUInt16LE(1, optOff + 44); // MajorImageVersion
  headersBuf.writeUInt16LE(0, optOff + 46); // MinorImageVersion
  headersBuf.writeUInt16LE(6, optOff + 48); // MajorSubsystemVersion
  headersBuf.writeUInt16LE(0, optOff + 50); // MinorSubsystemVersion
  headersBuf.writeUInt32LE(0, optOff + 52); // Win32VersionValue
  headersBuf.writeUInt32LE(nextRva, optOff + 56); // SizeOfImage
  headersBuf.writeUInt32LE(sizeOfHeaders, optOff + 60); // SizeOfHeaders
  headersBuf.writeUInt32LE(0, optOff + 64); // CheckSum (0 allowed for user-mode PE + SFX overlay)
  headersBuf.writeUInt16LE(2, optOff + 68); // Subsystem: IMAGE_SUBSYSTEM_WINDOWS_GUI (no console window)
  headersBuf.writeUInt16LE(0x8160, optOff + 70); // HIGH_ENTROPY_VA | DYNAMIC_BASE | NX_COMPAT | TERMINAL_SERVER_AWARE
  headersBuf.writeBigUInt64LE(0x100000n, optOff + 72); // SizeOfStackReserve (1 MB)
  headersBuf.writeBigUInt64LE(0x1000n, optOff + 80); // SizeOfStackCommit (4 KB)
  headersBuf.writeBigUInt64LE(0x100000n, optOff + 88); // SizeOfHeapReserve (1 MB)
  headersBuf.writeBigUInt64LE(0x1000n, optOff + 96); // SizeOfHeapCommit (4 KB)
  headersBuf.writeUInt32LE(0, optOff + 104); // LoaderFlags
  headersBuf.writeUInt32LE(16, optOff + 108); // NumberOfRvaAndSizes

  // Data Directories (starts at optOff + 112)
  const ddOff = optOff + 112;
  // [1] Import Table
  headersBuf.writeUInt32LE(rdataRva + importDirOff, ddOff + 1 * 8);
  headersBuf.writeUInt32LE(3 * 20, ddOff + 1 * 8 + 4);
  // [2] Resource Table (.rsrc icon)
  if (rsrcRva > 0) {
    headersBuf.writeUInt32LE(rsrcRva, ddOff + 2 * 8);
    headersBuf.writeUInt32LE(rsrcSize, ddOff + 2 * 8 + 4);
  }
  // [5] Base Relocation Table (.reloc)
  headersBuf.writeUInt32LE(relocRva, ddOff + 5 * 8);
  headersBuf.writeUInt32LE(relocBuf.length, ddOff + 5 * 8 + 4);
  // [12] IAT
  headersBuf.writeUInt32LE(rdataRva + iatKernel32Off, ddOff + 12 * 8);
  headersBuf.writeUInt32LE(iatTotalSize, ddOff + 12 * 8 + 4);

  // Section Headers (40 bytes each starting at optOff + 240)
  let rawCursor = sizeOfHeaders;
  const sectionBuffers: Buffer[] = [headersBuf];
  sections.forEach((sec, idx) => {
    const shOff = optOff + 240 + idx * 40;
    const rawSize = alignUp(sec.data.length, FILE_ALIGNMENT);
    headersBuf.write(sec.name.slice(0, 8), shOff + 0, "ascii");
    headersBuf.writeUInt32LE(sec.data.length, shOff + 8); // VirtualSize
    headersBuf.writeUInt32LE(sec.rva, shOff + 12); // VirtualAddress
    headersBuf.writeUInt32LE(rawSize, shOff + 16); // SizeOfRawData
    headersBuf.writeUInt32LE(rawCursor, shOff + 20); // PointerToRawData
    headersBuf.writeUInt32LE(0, shOff + 24);
    headersBuf.writeUInt32LE(0, shOff + 28);
    headersBuf.writeUInt16LE(0, shOff + 32);
    headersBuf.writeUInt16LE(0, shOff + 34);
    headersBuf.writeUInt32LE(sec.characteristics >>> 0, shOff + 36);

    const padded = Buffer.alloc(rawSize);
    sec.data.copy(padded, 0);
    sectionBuffers.push(padded);
    rawCursor += rawSize;
  });

  return Buffer.concat(sectionBuffers);
}
