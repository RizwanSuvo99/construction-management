import { Controller, Get, Header, Param, Post, Query, Res, StreamableFile, UploadedFile, UseInterceptors } from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { ApiBody, ApiConsumes, ApiOperation, ApiTags } from "@nestjs/swagger";
import type { Response } from "express";
import multer from "multer";
import { Me } from "../common/http.js";
import type { Principal } from "../common/principal.js";
import { QueryBool } from "../common/validation.js";
import { FilesService, MAX_UPLOAD_BYTES } from "./files.service.js";

export class FileQuery {
  @QueryBool() download?: boolean;
}

@ApiTags("Files")
@Controller("files")
export class FilesController {
  constructor(private readonly files: FilesService) {}

  @ApiOperation({ summary: "Upload an image or PDF up to 15 MB. Save a record with the returned id to attach it." })
  @ApiConsumes("multipart/form-data")
  @ApiBody({ schema: { type: "object", properties: { file: { type: "string", format: "binary" } } } })
  @UseInterceptors(FileInterceptor("file", { storage: multer.memoryStorage(), limits: { fileSize: MAX_UPLOAD_BYTES, files: 1 } }))
  @Post()
  upload(@Me() me: Principal, @UploadedFile() file: Express.Multer.File | undefined) {
    return this.files.upload(me, file);
  }

  @ApiOperation({ summary: "The file itself, for people who may see its record" })
  @Header("Cache-Control", "private, max-age=300")
  @Header("X-Content-Type-Options", "nosniff")
  @Get(":id")
  async open(@Me() me: Principal, @Param("id") id: string, @Query() query: FileQuery, @Res({ passthrough: true }) response: Response) {
    const file = await this.files.open(me, id);
    // PDFs open in a frame inside the app; nothing in the file may run as part of the site.
    response.setHeader("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'; img-src 'self' data:; object-src 'self'; frame-ancestors 'self'");
    return new StreamableFile(file.stream, { type: file.mimeType, length: file.size, disposition: `${query.download ? "attachment" : "inline"}; filename*=UTF-8''${encodeURIComponent(file.name)}` });
  }
}
