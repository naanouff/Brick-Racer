/**
 * @file brdf.frag.wgsl
 * @project w3dts
 * @description Pre-computes the 2D BRDF Look-Up Table (`rgba16float`):
 * - `.rg`: Karis / Khronos GGX split-sum scale & bias `(A, B)` using height-correlated Smith GGX with `a2 = roughness^4`.
 * - `.b`: Estevez & Kulla Charlie microfiber directional albedo `E_Charlie(NdotV, sheenRoughness)` for `KHR_materials_sheen`.
 * @author Cyril Tarriet
 */

const PI: f32 = 3.14159265359;
const SAMPLE_COUNT: u32 = 1024u;

fn RadicalInverse_VdC(bits_in: u32) -> f32 {
    var bits = bits_in;
    bits = (bits << 16u) | (bits >> 16u);
    bits = ((bits & 0x55555555u) << 1u) | ((bits & 0xAAAAAAAAu) >> 1u);
    bits = ((bits & 0x33333333u) << 2u) | ((bits & 0xCCCCCCCCu) >> 2u);
    bits = ((bits & 0x0F0F0F0Fu) << 4u) | ((bits & 0xF0F0F0F0u) >> 4u);
    bits = ((bits & 0x00FF00FFu) << 8u) | ((bits & 0xFF00FF00u) >> 8u);
    return f32(bits) * 2.3283064365386963e-10;
}

fn Hammersley(i: u32, N: u32) -> vec2<f32> {
    return vec2<f32>(f32(i) / f32(N), RadicalInverse_VdC(i));
}

fn ImportanceSampleGGX(Xi: vec2<f32>, roughness: f32) -> vec3<f32> {
    let a = roughness * roughness;
    let a2 = a * a;
    let phi = 2.0 * PI * Xi.x;
    let cosTheta = sqrt((1.0 - Xi.y) / (1.0 + (a2 - 1.0) * Xi.y));
    let sinTheta = sqrt(max(1.0 - cosTheta * cosTheta, 0.0));
    return vec3<f32>(sinTheta * cos(phi), sinTheta * sin(phi), cosTheta);
}

fn ImportanceSampleCharlie(Xi: vec2<f32>, sheenRoughness: f32) -> vec3<f32> {
    let alpha = sheenRoughness * sheenRoughness;
    let phi = 2.0 * PI * Xi.x;
    let sinTheta = pow(Xi.y, alpha / (2.0 * alpha + 1.0));
    let cosTheta = sqrt(max(1.0 - sinTheta * sinTheta, 0.0));
    return vec3<f32>(sinTheta * cos(phi), sinTheta * sin(phi), cosTheta);
}

fn V_SmithGGXCorrelated(NdotV: f32, NdotL: f32, roughness: f32) -> f32 {
    let a = roughness * roughness;
    let a2 = a * a;
    let lambdaV = NdotL * sqrt(NdotV * NdotV * (1.0 - a2) + a2);
    let lambdaL = NdotV * sqrt(NdotL * NdotL * (1.0 - a2) + a2);
    return 0.5 / max(lambdaV + lambdaL, 1e-5);
}

fn V_Ashikhmin(NdotL: f32, NdotV: f32) -> f32 {
    return clamp(1.0 / max(4.0 * (NdotL + NdotV - NdotL * NdotV), 1e-5), 0.0, 1.0);
}

@fragment
fn main(@location(0) uv_in: vec2<f32>) -> @location(0) vec4<f32> {
    // U = NdotV, V = perceptual roughness (fullscreen.vert already matches top-left texture origin).
    let NdotV = clamp(uv_in.x, 0.001, 0.999);
    let roughness = clamp(uv_in.y, 0.001, 0.999);
    let sheenRoughness = clamp(uv_in.y, 0.07, 1.0);

    let V = vec3<f32>(sqrt(1.0 - NdotV * NdotV), 0.0, NdotV);

    var A: f32 = 0.0;
    var B: f32 = 0.0;
    var C: f32 = 0.0;

    for (var i: u32 = 0u; i < SAMPLE_COUNT; i = i + 1u) {
        let Xi = Hammersley(i, SAMPLE_COUNT);

        // 1. GGX split-sum terms (A, B)
        let H_ggx = ImportanceSampleGGX(Xi, roughness);
        let VdotH_ggx = max(dot(V, H_ggx), 0.0);
        let L_ggx = normalize(2.0 * VdotH_ggx * H_ggx - V);
        let NdotL_ggx = max(L_ggx.z, 0.0);
        let NdotH_ggx = max(H_ggx.z, 0.0);

        if (NdotL_ggx > 0.0 && NdotH_ggx > 0.0) {
            let Vis = V_SmithGGXCorrelated(NdotV, NdotL_ggx, roughness);
            let NdotL_Vis_PDF = NdotL_ggx * Vis * (4.0 * VdotH_ggx / NdotH_ggx);
            let Fc = pow(1.0 - VdotH_ggx, 5.0);
            A += (1.0 - Fc) * NdotL_Vis_PDF;
            B += Fc * NdotL_Vis_PDF;
        }

        // 2. Charlie sheen directional albedo E_Charlie(NdotV, sheenRoughness)
        let H_ch = ImportanceSampleCharlie(Xi, sheenRoughness);
        let VdotH_ch = max(dot(V, H_ch), 0.0);
        let L_ch = normalize(2.0 * VdotH_ch * H_ch - V);
        let NdotL_ch = max(L_ch.z, 0.0);
        let NdotH_ch = max(H_ch.z, 0.0);

        if (NdotL_ch > 0.0 && NdotH_ch > 1e-5) {
            let Vis_ch = V_Ashikhmin(NdotL_ch, NdotV);
            C += (4.0 * Vis_ch * NdotL_ch * VdotH_ch) / NdotH_ch;
        }
    }

    let invCount = 1.0 / f32(SAMPLE_COUNT);
    return vec4<f32>(A * invCount, B * invCount, clamp(C * invCount, 0.0, 1.0), 1.0);
}
