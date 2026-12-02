// ARQUIVO GERADO por scripts/gen-oliver-kotlin.ts a partir de shared/oliverArt.ts — não edite à mão.
package com.fintrack.casal.ui.oliver

object OliverArt {
    /** Emoção → adesivo (drawable oliver_<id>). */
    val stickerForMood: Map<String, String> = mapOf(
        "joy" to "joy",
        "calm_proud" to "calm",
        "curious" to "calm",
        "sad" to "sad",
        "angry" to "angry",
        "celebrate" to "celebrate",
    )

    /** Onde fica o topo da cabeça em cada adesivo (coordenadas do adesivo 512×512). */
    val headAnchor: Map<String, HeadAnchor> = mapOf(
        "joy" to HeadAnchor(252f, 84f, 270f, -6f),
        "calm" to HeadAnchor(228f, 56f, 280f, 0f),
        "sad" to HeadAnchor(232f, 52f, 250f, 0f),
        "angry" to HeadAnchor(238f, 60f, 262f, 0f),
        "celebrate" to HeadAnchor(258f, 80f, 236f, 4f),
    )

    /** Acessórios de cada época, desenhados numa caixa de 100 de largura centrada no topo da cabeça. */
    val outfitShapes: Map<String, List<ArtShape>> = mapOf(
        "christmas" to listOf(
            ArtShape.PathShape("M -40 10 C -34 -30, -8 -58, 22 -60 C 38 -60, 46 -50, 50 -38 L 40 -34 C 32 -44, 22 -44, 14 -36 C 30 -18, 38 0, 40 10 Z", 0xFFF4978E, 0xFF7A4A3A, 3.2f, null),
            ArtShape.RectShape(-46f, 0f, 92f, 18f, 9f, 0xFFFFFFFF, 0xFF7A4A3A, 3.2f),
            ArtShape.CircleShape(49f, -38f, 11f, 0xFFFFFFFF, 0xFF7A4A3A, 3.2f),
        ),
        "newyear" to listOf(
            ArtShape.PathShape("M -20 8 L 4 -62 L 24 8 Z", 0xFFC8F0DC, 0xFF7A4A3A, 3.2f, null),
            ArtShape.PathShape("M -13 -12 L 18 -12 L 21 -2 L -16 -2 Z", 0xFFF9C6D3, null, null, 0.95f),
            ArtShape.PathShape("M -6 -34 L 11 -34 L 13 -26 L -8 -26 Z", 0xFFFBE7A1, null, null, 0.95f),
            ArtShape.CircleShape(4f, -64f, 8f, 0xFF9ADBC0, 0xFF7A4A3A, 2.4f),
            ArtShape.CircleShape(-40f, -40f, 3f, 0xFFF9C6D3, null, null),
            ArtShape.CircleShape(46f, -28f, 3f, 0xFFFBE7A1, null, null),
            ArtShape.CircleShape(38f, -58f, 2.5f, 0xFFC3B5F5, null, null),
        ),
        "carnival" to listOf(
            ArtShape.EllipseShape(30f, -26f, 6f, 18f, 0xFFC3B5F5, 0xFF7A4A3A, 2f, 25f),
            ArtShape.EllipseShape(40f, -22f, 6f, 18f, 0xFF9ADBC0, 0xFF7A4A3A, 2f, 45f),
            ArtShape.EllipseShape(20f, -28f, 5f, 15f, 0xFFF9C6D3, 0xFF7A4A3A, 2f, 5f),
            ArtShape.PathShape("M 4 2 C 10 -12, 26 -12, 32 -4 C 38 -12, 54 -12, 60 2 C 54 14, 40 14, 32 6 C 24 14, 10 14, 4 2 Z", 0xFFBDEBD5, 0xFF7A4A3A, 3.2f, null),
            ArtShape.EllipseShape(19f, 1f, 6f, 4f, 0xFFF9C6D3, null, null, 0f),
            ArtShape.EllipseShape(45f, 1f, 6f, 4f, 0xFFF9C6D3, null, null, 0f),
            ArtShape.CircleShape(-42f, -30f, 4f, 0xFFFBE7A1, null, null),
            ArtShape.CircleShape(-30f, -52f, 3f, 0xFF9ADBC0, null, null),
            ArtShape.CircleShape(70f, -40f, 3.5f, 0xFFF9C6D3, null, null),
        ),
        "easter" to listOf(
            ArtShape.EllipseShape(-22f, -40f, 12f, 36f, 0xFFFFFFFF, 0xFF7A4A3A, 3.2f, -12f),
            ArtShape.EllipseShape(-22f, -38f, 6f, 26f, 0xFFF9C6D3, null, null, -12f),
            ArtShape.EllipseShape(22f, -40f, 12f, 36f, 0xFFFFFFFF, 0xFF7A4A3A, 3.2f, 12f),
            ArtShape.EllipseShape(22f, -38f, 6f, 26f, 0xFFF9C6D3, null, null, 12f),
            ArtShape.PathShape("M -44 8 C -30 -8, 30 -8, 44 8", null, 0xFFF9C6D3, 7f, null),
        ),
        "valentines" to listOf(
            ArtShape.PathShape("M -58 -3.9000000000000004 C -70.6 -12.9, -64.3 -21.9, -58 -15.15 C -51.7 -21.9, -45.4 -12.9, -58 -3.9000000000000004 Z", 0xFFF7A8B8, 0xFF7A4A3A, 2f, null),
            ArtShape.PathShape("M 62 -20.1 C 46.6 -31.1, 54.3 -42.1, 62 -33.85 C 69.7 -42.1, 77.4 -31.1, 62 -20.1 Z", 0xFFF7A8B8, 0xFF7A4A3A, 2f, null),
            ArtShape.PathShape("M 52 42.3 C 42.2 35.3, 47.1 28.299999999999997, 52 33.55 C 56.9 28.299999999999997, 61.8 35.3, 52 42.3 Z", 0xFFF9C6D3, 0xFF7A4A3A, 2f, null),
            ArtShape.PathShape("M 18 2 L 30 -10 L 32 6 Z", 0xFFF7A8B8, 0xFF7A4A3A, 2.4f, null),
            ArtShape.PathShape("M 46 2 L 34 -10 L 32 6 Z", 0xFFF7A8B8, 0xFF7A4A3A, 2.4f, null),
            ArtShape.CircleShape(32f, -2f, 4.5f, 0xFFF28B9B, 0xFF7A4A3A, 2f),
        ),
        "anniversary" to listOf(
            ArtShape.PathShape("M -60 -11 C -74 -21, -67 -31, -60 -23.5 C -53 -31, -46 -21, -60 -11 Z", 0xFFF7A8B8, 0xFF7A4A3A, 2f, null),
            ArtShape.PathShape("M 64 -25.2 C 47.2 -37.2, 55.6 -49.2, 64 -40.2 C 72.4 -49.2, 80.8 -37.2, 64 -25.2 Z", 0xFFF28B9B, 0xFF7A4A3A, 2f, null),
            ArtShape.PathShape("M -48 36.3 C -57.8 29.3, -52.9 22.299999999999997, -48 27.55 C -43.1 22.299999999999997, -38.2 29.3, -48 36.3 Z", 0xFFF9C6D3, 0xFF7A4A3A, 2f, null),
            ArtShape.PathShape("M 58 41.2 C 46.8 33.2, 52.4 25.2, 58 31.2 C 63.6 25.2, 69.2 33.2, 58 41.2 Z", 0xFFF9C6D3, 0xFF7A4A3A, 2f, null),
            ArtShape.PathShape("M 16 2 L 30 -12 L 32 6 Z", 0xFFFBE7A1, 0xFF7A4A3A, 2.4f, null),
            ArtShape.PathShape("M 48 2 L 34 -12 L 32 6 Z", 0xFFFBE7A1, 0xFF7A4A3A, 2.4f, null),
            ArtShape.CircleShape(32f, -2f, 5f, 0xFFF7A8B8, 0xFF7A4A3A, 2f),
            ArtShape.CircleShape(-20f, -48f, 3f, 0xFFFBE7A1, null, null),
            ArtShape.CircleShape(20f, -56f, 2.5f, 0xFFC3B5F5, null, null),
        ),
        "saojoao" to listOf(
            ArtShape.PathShape("M -28 4 C -30 -30, 30 -30, 28 4 Z", 0xFFE9C98B, 0xFF7A4A3A, 3.2f, null),
            ArtShape.RectShape(-29f, -8f, 58f, 8f, 3f, 0xFFF4978E, 0xFF7A4A3A, 2f),
            ArtShape.EllipseShape(0f, 6f, 56f, 12f, 0xFFF1D7A0, 0xFF7A4A3A, 3.2f, 0f),
            ArtShape.PathShape("M -20 -18 L -12 -10 M -2 -24 L 6 -16 M 14 -20 L 20 -12", null, 0xFFC9A66B, 2f, null),
        ),
        "halloween" to listOf(
            ArtShape.PathShape("M -26 4 C -18 -30, -4 -62, 20 -74 C 18 -60, 22 -44, 28 -34 C 30 -20, 28 -6, 26 4 Z", 0xFFC3B5F5, 0xFF7A4A3A, 3.2f, null),
            ArtShape.RectShape(-27f, -10f, 54f, 10f, 3f, 0xFFFBE7A1, 0xFF7A4A3A, 2f),
            ArtShape.EllipseShape(0f, 6f, 54f, 11f, 0xFFB5A3EF, 0xFF7A4A3A, 3.2f, 0f),
            ArtShape.CircleShape(58f, -40f, 3f, 0xFFFBE7A1, null, null),
            ArtShape.CircleShape(-56f, -24f, 2.5f, 0xFFF9C6D3, null, null),
        ),
    )

    /** Elementos extras por humor (ex.: o "?" do curioso), em coordenadas do adesivo. */
    val moodExtra: Map<String, List<ArtShape>> = mapOf(
        "curious" to listOf(
            ArtShape.CircleShape(438f, 104f, 34f, 0xFFFFFFFF, 0xFF7A4A3A, 3f),
            ArtShape.TextShape(438f, 118f, "?", 0xFF7A4A3A, 44f, true),
        ),
    )
}
