export const openApiSpec = {
  openapi: "3.0.3",
  info: {
    title: "Learn Languages REST API",
    version: "1.1.0",
    description: "Deck, card, course, chapter, and lesson management via HTTP. Requires an API key (Settings → API Keys).",
  },
  servers: [{ url: "/api/v1", description: "API base path" }],
  components: {
    securitySchemes: {
      bearerAuth: { type: "http", scheme: "bearer", description: "API key prefixed with `ll_`" },
    },
    schemas: {
      Deck: {
        type: "object",
        properties: {
          id: { type: "integer", example: 1 },
          name: { type: "string", example: "Spanish Vocab" },
          desc: { type: "string", example: "" },
          userId: { type: "string", example: "abc-123" },
          visibility: { type: "string", enum: ["PUBLIC", "PRIVATE"], example: "PRIVATE" },
          cardCount: { type: "integer", example: 42 },
          createdAt: { type: "string", format: "date-time" },
          updatedAt: { type: "string", format: "date-time" },
        },
        required: ["id", "name", "desc", "userId", "visibility", "createdAt", "updatedAt"],
      },
      Meaning: {
        type: "object",
        properties: {
          partOfSpeech: { type: "string", nullable: true, example: "noun" },
          definition: { type: "string", example: "a greeting" },
          examples: {
            type: "array",
            items: {
              type: "object",
              properties: {
                example: { type: "string", example: "Hello, world!" },
                translation: { type: "string", nullable: true, example: "你好，世界！" },
              },
              required: ["example"],
            },
          },
        },
        required: ["definition"],
      },
      Card: {
        type: "object",
        properties: {
          id: { type: "integer", example: 1 },
          deckId: { type: "integer", example: 10 },
          word: { type: "string", example: "hello" },
          ipa: { type: "string", nullable: true, example: "həˈloʊ" },
          queryLang: { type: "string", example: "English" },
          cardType: { type: "string", enum: ["WORD", "PHRASE", "SENTENCE"], example: "WORD" },
          hidden: { type: "boolean", example: false },
          meanings: { type: "array", items: { $ref: "#/components/schemas/Meaning" } },
        },
        required: ["id", "deckId", "word", "ipa", "queryLang", "cardType", "hidden", "meanings"],
      },
      Error: {
        type: "object",
        properties: { error: { type: "string", example: "Unauthorized" } },
        required: ["error"],
      },
      CreateDeckRequest: {
        type: "object",
        properties: {
          name: { type: "string", example: "My Deck" },
          desc: { type: "string", example: "Vocabulary" },
          visibility: { type: "string", enum: ["PUBLIC", "PRIVATE"], example: "PRIVATE" },
        },
        required: ["name"],
      },
      CreateCardRequest: {
        type: "object",
        properties: {
          word: { type: "string", example: "hello" },
          ipa: { type: "string", example: "həˈloʊ" },
          queryLang: { type: "string", example: "English" },
          cardType: { type: "string", enum: ["WORD", "PHRASE", "SENTENCE"], example: "WORD" },
          meanings: { type: "array", items: { $ref: "#/components/schemas/Meaning" } },
        },
        required: ["word"],
      },
      Course: {
        type: "object",
        properties: {
          id: { type: "integer", example: 1 },
          title: { type: "string", example: "Uyghur Course" },
          description: { type: "string", example: "Beginner Uyghur" },
          language: { type: "string", example: "Uyghur" },
          learnerLanguage: { type: "string", example: "Chinese" },
          userId: { type: "string" },
          visibility: { type: "string", enum: ["PUBLIC", "PRIVATE"] },
        },
        required: ["id", "title", "userId", "visibility"],
      },
      Chapter: {
        type: "object",
        properties: {
          id: { type: "integer" },
          courseId: { type: "integer" },
          title: { type: "string" },
          sortOrder: { type: "integer" },
        },
      },
      ChapterItem: {
        type: "object",
        properties: {
          id: { type: "integer" },
          chapterId: { type: "integer" },
          type: { type: "string", enum: ["LESSON", "ARTICLE", "DIALOGUE", "MEMORIZE", "EXERCISE"] },
          title: { type: "string" },
          sortOrder: { type: "integer" },
          content: { type: "object", description: "Lesson content JSON (article, dialogue, vocabulary, grammar, exercises)" },
          deckId: { type: "integer", nullable: true },
        },
      },
      CreateCourseRequest: {
        type: "object",
        properties: {
          title: { type: "string", example: "My Course" },
          description: { type: "string" },
          language: { type: "string", example: "English" },
          learnerLanguage: { type: "string", example: "Chinese" },
          visibility: { type: "string", enum: ["PUBLIC", "PRIVATE"] },
        },
        required: ["title"],
      },
      CreateChapterRequest: {
        type: "object",
        properties: { title: { type: "string" }, sortOrder: { type: "integer" } },
        required: ["title"],
      },
      CreateItemRequest: {
        type: "object",
        properties: {
          title: { type: "string" },
          type: { type: "string", enum: ["LESSON", "ARTICLE", "DIALOGUE", "MEMORIZE", "EXERCISE"] },
          content: { type: "object", description: "Lesson content JSON" },
          sortOrder: { type: "integer" },
        },
        required: ["title"],
      },
    },
  },
  security: [{ bearerAuth: [] }],
  tags: [
    { name: "Decks", description: "Deck CRUD operations" },
    { name: "Cards", description: "Card CRUD operations" },
    { name: "Courses", description: "Course CRUD operations" },
    { name: "Chapters", description: "Chapter CRUD operations" },
    { name: "Items", description: "Lesson item CRUD operations" },
  ],
  paths: {
    "/decks": {
      get: {
        tags: ["Decks"],
        summary: "List decks",
        description: "Returns all decks owned by the authenticated user.",
        responses: {
          "200": { description: "List of decks", content: { "application/json": { schema: { type: "object", properties: { decks: { type: "array", items: { $ref: "#/components/schemas/Deck" } } } } } } },
          "401": { description: "Unauthorized", content: { "application/json": { schema: { $ref: "#/components/schemas/Error" } } } },
        },
      },
      post: {
        tags: ["Decks"],
        summary: "Create deck",
        requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/CreateDeckRequest" } } } },
        responses: {
          "201": { description: "Created deck", content: { "application/json": { schema: { type: "object", properties: { deck: { $ref: "#/components/schemas/Deck" } } } } } },
          "401": { description: "Unauthorized", content: { "application/json": { schema: { $ref: "#/components/schemas/Error" } } } },
        },
      },
    },
    "/decks/{id}": {
      get: {
        tags: ["Decks"],
        summary: "Get deck",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
        responses: {
          "200": { description: "Deck details", content: { "application/json": { schema: { type: "object", properties: { deck: { $ref: "#/components/schemas/Deck" } } } } } },
          "403": { description: "Forbidden (not owner, deck is private)", content: { "application/json": { schema: { $ref: "#/components/schemas/Error" } } } },
          "404": { description: "Not found", content: { "application/json": { schema: { $ref: "#/components/schemas/Error" } } } },
        },
      },
      put: {
        tags: ["Decks"],
        summary: "Update deck",
        description: "Owner only. All fields optional.",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
        requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/CreateDeckRequest" } } } },
        responses: {
          "200": { description: "Updated deck", content: { "application/json": { schema: { type: "object", properties: { deck: { $ref: "#/components/schemas/Deck" } } } } } },
          "403": { description: "Forbidden", content: { "application/json": { schema: { $ref: "#/components/schemas/Error" } } } },
        },
      },
      delete: {
        tags: ["Decks"],
        summary: "Delete deck",
        description: "Owner only. Deletes deck and all its cards.",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
        responses: {
          "204": { description: "Deleted" },
          "403": { description: "Forbidden", content: { "application/json": { schema: { $ref: "#/components/schemas/Error" } } } },
        },
      },
    },
    "/decks/{id}/cards": {
      get: {
        tags: ["Cards"],
        summary: "List cards",
        description: "Owners see hidden cards; others don't.",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
        responses: {
          "200": { description: "List of cards", content: { "application/json": { schema: { type: "object", properties: { cards: { type: "array", items: { $ref: "#/components/schemas/Card" } } } } } } },
          "403": { description: "Forbidden", content: { "application/json": { schema: { $ref: "#/components/schemas/Error" } } } },
        },
      },
      post: {
        tags: ["Cards"],
        summary: "Create card",
        description: "Owner only.",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
        requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/CreateCardRequest" } } } },
        responses: {
          "201": { description: "Created card", content: { "application/json": { schema: { type: "object", properties: { card: { $ref: "#/components/schemas/Card" } } } } } },
          "403": { description: "Forbidden", content: { "application/json": { schema: { $ref: "#/components/schemas/Error" } } } },
        },
      },
    },
    "/cards/{id}": {
      put: {
        tags: ["Cards"],
        summary: "Update card",
        description: "Owner only. All fields optional.",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
        requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/CreateCardRequest" } } } },
        responses: {
          "200": { description: "Updated card", content: { "application/json": { schema: { type: "object", properties: { card: { $ref: "#/components/schemas/Card" } } } } } },
          "403": { description: "Forbidden", content: { "application/json": { schema: { $ref: "#/components/schemas/Error" } } } },
        },
      },
      delete: {
        tags: ["Cards"],
        summary: "Delete card",
        description: "Owner only.",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
        responses: {
          "204": { description: "Deleted" },
          "403": { description: "Forbidden", content: { "application/json": { schema: { $ref: "#/components/schemas/Error" } } } },
        },
      },
    },
    "/courses": {
      get: {
        tags: ["Courses"],
        summary: "List my courses",
        responses: {
          "200": { description: "List of courses", content: { "application/json": { schema: { type: "object", properties: { courses: { type: "array", items: { $ref: "#/components/schemas/Course" } } } } } } },
          "401": { description: "Unauthorized", content: { "application/json": { schema: { $ref: "#/components/schemas/Error" } } } },
        },
      },
      post: {
        tags: ["Courses"],
        summary: "Create course",
        requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/CreateCourseRequest" } } } },
        responses: {
          "201": { description: "Created", content: { "application/json": { schema: { type: "object", properties: { courseId: { type: "integer" } } } } } },
          "401": { description: "Unauthorized", content: { "application/json": { schema: { $ref: "#/components/schemas/Error" } } } },
        },
      },
    },
    "/courses/{id}": {
      get: {
        tags: ["Courses"],
        summary: "Get course (with chapters and items)",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
        responses: {
          "200": { description: "Course detail", content: { "application/json": { schema: { type: "object", properties: { course: { $ref: "#/components/schemas/Course" }, chapters: { type: "array", items: { type: "object", properties: { id: { type: "integer" }, title: { type: "string" }, sortOrder: { type: "integer" }, items: { type: "array", items: { $ref: "#/components/schemas/ChapterItem" } } } } } } } } } },
          "403": { description: "Forbidden (not owner, course is private)", content: { "application/json": { schema: { $ref: "#/components/schemas/Error" } } } },
          "404": { description: "Not found", content: { "application/json": { schema: { $ref: "#/components/schemas/Error" } } } },
        },
      },
      put: {
        tags: ["Courses"],
        summary: "Update course (owner only)",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
        requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/CreateCourseRequest" } } } },
        responses: {
          "200": { description: "Updated", content: { "application/json": { schema: { type: "object", properties: { course: { $ref: "#/components/schemas/Course" } } } } } },
          "403": { description: "Forbidden", content: { "application/json": { schema: { $ref: "#/components/schemas/Error" } } } },
        },
      },
      delete: {
        tags: ["Courses"],
        summary: "Delete course (owner only, cascades chapters+items)",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
        responses: {
          "204": { description: "Deleted" },
          "403": { description: "Forbidden", content: { "application/json": { schema: { $ref: "#/components/schemas/Error" } } } },
        },
      },
    },
    "/courses/{id}/chapters": {
      get: {
        tags: ["Chapters"],
        summary: "List chapters",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
        responses: {
          "200": { description: "List of chapters", content: { "application/json": { schema: { type: "object", properties: { chapters: { type: "array", items: { $ref: "#/components/schemas/Chapter" } } } } } } },
        },
      },
      post: {
        tags: ["Chapters"],
        summary: "Add chapter (owner only)",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
        requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/CreateChapterRequest" } } } },
        responses: {
          "201": { description: "Created", content: { "application/json": { schema: { type: "object", properties: { chapterId: { type: "integer" } } } } } },
          "403": { description: "Forbidden", content: { "application/json": { schema: { $ref: "#/components/schemas/Error" } } } },
        },
      },
    },
    "/chapters/{id}": {
      put: {
        tags: ["Chapters"],
        summary: "Update chapter (owner only)",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
        requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/CreateChapterRequest" } } } },
        responses: {
          "200": { description: "Updated", content: { "application/json": { schema: { type: "object", properties: { success: { type: "boolean" } } } } } },
          "403": { description: "Forbidden", content: { "application/json": { schema: { $ref: "#/components/schemas/Error" } } } },
        },
      },
      delete: {
        tags: ["Chapters"],
        summary: "Delete chapter (owner only, cascades items)",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
        responses: { "204": { description: "Deleted" }, "403": { description: "Forbidden", content: { "application/json": { schema: { $ref: "#/components/schemas/Error" } } } } },
      },
    },
    "/chapters/{id}/items": {
      get: {
        tags: ["Items"],
        summary: "List items in chapter",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
        responses: {
          "200": { description: "List of items", content: { "application/json": { schema: { type: "object", properties: { items: { type: "array", items: { $ref: "#/components/schemas/ChapterItem" } } } } } } },
        },
      },
      post: {
        tags: ["Items"],
        summary: "Create lesson item (owner only)",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
        requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/CreateItemRequest" } } } },
        responses: {
          "201": { description: "Created", content: { "application/json": { schema: { type: "object", properties: { itemId: { type: "integer" } } } } } },
          "403": { description: "Forbidden", content: { "application/json": { schema: { $ref: "#/components/schemas/Error" } } } },
        },
      },
    },
    "/items/{id}": {
      get: {
        tags: ["Items"],
        summary: "Get item detail (with content JSON)",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
        responses: {
          "200": { description: "Item detail", content: { "application/json": { schema: { type: "object", properties: { item: { $ref: "#/components/schemas/ChapterItem" } } } } } },
          "404": { description: "Not found", content: { "application/json": { schema: { $ref: "#/components/schemas/Error" } } } },
        },
      },
      put: {
        tags: ["Items"],
        summary: "Update item content/title (owner only)",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
        requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/CreateItemRequest" } } } },
        responses: {
          "200": { description: "Updated", content: { "application/json": { schema: { type: "object", properties: { item: { $ref: "#/components/schemas/ChapterItem" } } } } } },
          "403": { description: "Forbidden", content: { "application/json": { schema: { $ref: "#/components/schemas/Error" } } } },
        },
      },
      delete: {
        tags: ["Items"],
        summary: "Delete item (owner only)",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
        responses: { "204": { description: "Deleted" }, "403": { description: "Forbidden", content: { "application/json": { schema: { $ref: "#/components/schemas/Error" } } } } },
      },
    },
  },
} as const;

export type OpenApiSpec = typeof openApiSpec;
