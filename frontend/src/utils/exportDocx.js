import { Document, Packer, Paragraph, TextRun } from "docx";

export async function exportTextAsDocx({ title, text, filename }) {
  const doc = new Document({
    sections: [
      {
        properties: {},
        children: [
          new Paragraph({
            children: [
              new TextRun({
                text: title ?? "StudyLens Export",
                bold: true,
                size: 32,
              }),
            ],
          }),
          new Paragraph({ text: "" }),
          ...text.split("\n").map((line) => new Paragraph({ text: line })),
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename ?? "studylens-export.docx";
  anchor.click();
  URL.revokeObjectURL(url);
}
