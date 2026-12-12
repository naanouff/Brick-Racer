/**
 * @file helperLineBlend.ts
 * @description Helper line pipelines blend the vertex rgba. The shaders already
 * forward it; the built-in pipelines were replacing the pixel.
 */

import {
  ShaderLoader,
  getMsaaSampleCount,
  type Engine,
} from '@naanouff/w3dts-core';

/** Straight alpha. RGB stays the line color; alpha is the mix. */
export const HELPER_LINE_BLEND: GPUBlendState = {
  color: { srcFactor: 'src-alpha', dstFactor: 'one-minus-src-alpha', operation: 'add' },
  alpha: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha', operation: 'add' },
};

/**
 * Line-list pipelines reject a non-zero depth bias (the pipeline is invalid
 * and the frame is dropped). The grid clears the floor with a Y epsilon.
 */
export const HELPER_LINE_DEPTH: GPUDepthStencilState = {
  format: 'depth24plus',
  depthWriteEnabled: false,
  depthCompare: 'less-equal',
};

type LineFactory = {
  helperPipeline: GPURenderPipeline;
  helperPipelineHdrLineListNoDepth: GPURenderPipeline;
  helperPipelineLDR: GPURenderPipeline;
  helperPipelineLDRLineListNoDepth: GPURenderPipeline;
  helperPipelineLinesLdrUnorm8: GPURenderPipeline;
  helperPipelineLinesLdrUnorm8NoDepth: GPURenderPipeline;
  helperTriangleListScreenOverlayPipelineLDR: GPURenderPipeline;
  helperPipelineGBuffer: GPURenderPipeline;
  helperPipelineGBufferMsaa: GPURenderPipeline;
};

const LINE_BUFFERS: GPUVertexBufferLayout[] = [
  {
    arrayStride: 28,
    attributes: [
      { shaderLocation: 0, offset: 0, format: 'float32x3' },
      { shaderLocation: 1, offset: 12, format: 'float32x4' },
    ],
  },
];

function colorTarget(format: GPUTextureFormat, blend: boolean): GPUColorTargetState {
  return blend ? { format, blend: HELPER_LINE_BLEND } : { format };
}

function linePipeline(
  device: GPUDevice,
  layout: GPUPipelineLayout,
  vert: GPUShaderModule,
  frag: GPUShaderModule,
  label: string,
  targets: GPUColorTargetState[],
  topology: GPUPrimitiveTopology,
  depth: boolean,
  samples: number
): GPURenderPipeline {
  return device.createRenderPipeline({
    label,
    layout,
    vertex: { module: vert, entryPoint: 'main', buffers: LINE_BUFFERS },
    fragment: { module: frag, entryPoint: 'main', targets },
    primitive:
      topology === 'triangle-list' ? { topology, cullMode: 'none' } : { topology },
    ...(depth ? { depthStencil: HELPER_LINE_DEPTH } : {}),
    ...(samples > 1 ? { multisample: { count: samples, mask: 0xffffffff } } : {}),
  });
}

/**
 * Replaces Debug.drawLine and the vector line overlay pipelines so a vertex
 * alpha below 1 mixes with the pixel already in the target.
 */
export async function enableHelperLineAlphaBlend(engine: Engine): Promise<void> {
  try {
    await installHelperLineAlphaBlend(engine);
  } catch (err) {
    console.error('[helperLineBlend] line pass stays opaque', err);
  }
}

async function installHelperLineAlphaBlend(engine: Engine): Promise<void> {
  const manager = engine.pipelineManager as unknown as { builtInFactory?: LineFactory };
  const factory = manager.builtInFactory;
  if (!factory) return;
  const device = engine.renderer.device;
  const [vertCode, fragCode, gbufCode] = await Promise.all([
    ShaderLoader.load('/shaders/helpers/line.vert.wgsl'),
    ShaderLoader.load('/shaders/helpers/line.frag.wgsl'),
    ShaderLoader.load('/shaders/helpers/line_gbuffer.frag.wgsl'),
  ]);
  const vert = device.createShaderModule({ label: 'Line vert (blend)', code: vertCode });
  const frag = device.createShaderModule({ label: 'Line frag (blend)', code: fragCode });
  const gbuf = device.createShaderModule({ label: 'Line gbuffer frag (blend)', code: gbufCode });
  const layout = device.createPipelineLayout({
    bindGroupLayouts: [engine.pipelineManager.frameBindGroupLayout],
  });
  const canvas = engine.renderer.context.canvasFormat;
  const samples = getMsaaSampleCount();
  const hdr = [colorTarget('rgba16float', true)];
  const ldr = [colorTarget(canvas, true)];
  const unorm = [colorTarget('rgba8unorm', true)];
  const gbuffer = [colorTarget('rgba16float', true), colorTarget('rgba8unorm', false)];

  factory.helperPipeline = linePipeline(device, layout, vert, frag, 'Helper Lines (HDR, blend)', hdr, 'line-list', true, 1);
  factory.helperPipelineHdrLineListNoDepth = linePipeline(device, layout, vert, frag, 'Helper Lines (HDR, no depth, blend)', hdr, 'line-list', false, 1);
  factory.helperPipelineLDR = linePipeline(device, layout, vert, frag, 'Helper Lines (LDR, blend)', ldr, 'line-list', true, 1);
  factory.helperPipelineLDRLineListNoDepth = linePipeline(device, layout, vert, frag, 'Helper Lines (LDR canvas, no depth, blend)', ldr, 'line-list', false, 1);
  factory.helperPipelineLinesLdrUnorm8 = linePipeline(device, layout, vert, frag, 'Helper Lines (LDR rgba8unorm, blend)', unorm, 'line-list', true, 1);
  factory.helperPipelineLinesLdrUnorm8NoDepth = linePipeline(device, layout, vert, frag, 'Helper Lines (LDR rgba8unorm, no depth, blend)', unorm, 'line-list', false, 1);
  factory.helperTriangleListScreenOverlayPipelineLDR = linePipeline(
    device,
    layout,
    vert,
    frag,
    'Helper Triangles Screen Overlay (LDR, no depth, blend)',
    ldr,
    'triangle-list',
    false,
    1
  );
  const gbufferPipeline = (sampleCount: number) =>
    linePipeline(
      device,
      layout,
      vert,
      gbuf,
      `Helper Lines (HDR GBuffer, blend${sampleCount > 1 ? ` MSAA ${sampleCount}x` : ''})`,
      gbuffer,
      'line-list',
      true,
      sampleCount
    );
  factory.helperPipelineGBuffer = gbufferPipeline(1);
  factory.helperPipelineGBufferMsaa = samples > 1 ? gbufferPipeline(samples) : factory.helperPipelineGBuffer;
}
