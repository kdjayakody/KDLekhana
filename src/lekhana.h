#pragma once
#ifdef __cplusplus
extern "C" {
#endif
int kdl_size(void);
unsigned char *kdl_data(void);
float *kdl_input(void);
float *kdl_features(void);
int kdl_init(int len);
float *kdl_run(void);
#ifdef __cplusplus
}
#endif
